"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, RotateCcw, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackPanel } from "@/components/student/feedback-panel";
import { AnswerMark, AnswerOption, answerState } from "@/components/student/practice/answer-option";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { ContinueClass, useClassFlow } from "@/components/student/practice/class-flow";
import { PracticeActionBar, PracticeFrame, PracticeHeader } from "@/components/student/practice/practice-shell";
import { AnswerRow, Mixed, SentenceStructure } from "@/components/student/practice/sentence-structure";
import { ToneText } from "@/components/student/tone-text";
import { usePracticeClock } from "@/components/student/use-practice-clock";
import { recordSessionTime } from "@/actions/student";
import type { ErrorKind } from "@/lib/answer-memory";
import type { Gloss } from "@/lib/class-data";
import {
  AVAILABLE_LEVELS,
  LEVELS,
  TYPE_LABEL,
  buildSession,
  checkOrdena,
  eligeOptions,
  pinyinOf,
  pointsOf,
  questionsOf,
  sentenceOf,
  type AlRevesItem,
  type EligeItem,
  type GrammarItem,
  type Level,
  type OrdenaItem,
  type Question,
} from "@/lib/grammar-levels";
import { noteHomeChange } from "@/lib/home-freshness";
import { enqueueAnswer } from "@/lib/outbox";
import { seedFrom, seededRng, shuffled } from "@/lib/pairing";
import { breakdownOf, keyPiece } from "@/lib/sentence-breakdown";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Piloto «Gramática por niveles» (/lab/gramatica-niveles), tanda 3 del brief: Ordena, Elige y
// Al revés de HSK 1 sobre contenido/gramatica/hsk-1.json (en borrador: por eso solo en /lab).
// Escalera de HSK 1: fichas exactas (sin trampas), pinyin visible, regla a la vista. En Elige la
// regla sale al responder, porque su título nombra la pieza. El laboratorio no guarda nada; dentro de
// «Clase de hoy» (ClassGrammar), cada respuesta va a la memoria.

const SIZE = 10;
type Result = { question: Question; ok: boolean };

export function GrammarLevelsLab() {
  const [level, setLevel] = useState<Level>(1);
  const [point, setPoint] = useState<string>("all");
  const [session, setSession] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [round, setRound] = useState(0);
  const [answered, setAnswered] = useState<boolean | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, session]);

  const start = (items?: Question[]) => {
    const pool = questionsOf(level, { point: point === "all" ? undefined : point });
    setSession(items ?? buildSession(pool, SIZE, Math.random));
    setIndex(0);
    setResults([]);
    setAnswered(null);
    setRound((r) => r + 1);
  };

  if (!session) return <Setup level={level} onLevel={setLevel} point={point} onPoint={setPoint} onStart={() => start()} />;
  if (index >= session.length) return <Finished results={results} onAgain={() => start()} onRetry={(qs) => start(qs)} onSetup={() => setSession(null)} />;

  const question = session[index];
  const { item } = question;
  const isLast = index === session.length - 1;
  const next = () => {
    setResults((r) => [...r, { question, ok: answered === true }]);
    setAnswered(null);
    setIndex((i) => i + 1);
  };
  const key = `${round}-${index}-${item.id}`;
  const props = { onAnswer: setAnswered, answered, question, isLast, onNext: next };

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 sm:px-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold tracking-[0.14em] text-gold uppercase">
            <span>Práctica · Gramática</span>
            <span className="tabular-nums">{String(index + 1).padStart(2, "0")} / {session.length}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={session.length} aria-valuenow={index + 1}>
            <div className="h-full bg-(--dim-ctx) transition-[width]" style={{ width: `${((index + 1) / session.length) * 100}%` }} />
          </div>
        </div>
        <Exercise key={key} {...props} />
      </main>
    </div>
  );
}

/** Los tres ejercicios en marcha, según el tipo. */
function Exercise({ question, ...props }: Omit<ExerciseProps<GrammarItem>, "item">) {
  const { item } = question;
  if (item.type === "ordena") return <Ordena item={item} question={question} {...props} />;
  if (item.type === "elige") return <Elige item={item} question={question} {...props} />;
  return <AlReves item={item} question={question} {...props} />;
}

const MISS_KIND = { ordena: "order", elige: "incorrect", "al-reves": "meaning" } as const satisfies Record<GrammarItem["type"], ErrorKind>;

/**
 * Un punto de gramática dentro de «Clase de hoy»: los mismos ejercicios, con la cabecera de las prácticas,
 * la palabra que aún no vio con su significado, y guardando cada respuesta. Al terminar avisa a la clase.
 */
export function ClassGrammar({ questions }: { questions: readonly { question: Question; glosses: Gloss[] }[] }) {
  const classId = useClassFlow()?.classId;
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<boolean | null>(null);
  const sessionId = useRef<string | null>(null);
  const { touch, activeMs } = usePracticeClock(() => {});
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index]);

  const entry = questions[index];
  if (!entry) return <ContinueClass />;
  const { question, glosses } = entry;
  const answer = (ok: boolean) => {
    touch();
    setAnswered(ok);
    sessionId.current ??= crypto.randomUUID();
    enqueueAnswer({ exercise: "gramatica", sessionId: sessionId.current, classId, item: question.item.id, hit: ok, detail: ok ? undefined : { kind: MISS_KIND[question.item.type] } });
    noteHomeChange(recordSessionTime({ sessionId: sessionId.current, activeMs: activeMs() }).catch(() => false));
  };
  return (
    <PracticeFrame>
      <PracticeHeader title="Gramática · en borrador, sin revisar" index={index} count={questions.length} />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 sm:px-6">
        {glosses.map((g) => (
          <p key={g.hanzi} className="text-sm text-muted-foreground">
            Aún no la viste: <span lang="zh-Hans" className="font-hanzi text-base text-foreground">{g.hanzi}</span> <ToneText pinyin={g.pinyin} colored /> · {g.meaning}
          </p>
        ))}
        <Exercise key={question.item.id} question={question} answered={answered} onAnswer={answer} isLast={index === questions.length - 1} onNext={() => { setAnswered(null); setIndex(index + 1); }} />
      </main>
    </PracticeFrame>
  );
}

type ExerciseProps<T extends GrammarItem> = {
  item: T;
  question: Question;
  answered: boolean | null;
  onAnswer: (ok: boolean) => void;
  isLast: boolean;
  onNext: () => void;
};

/** Modo, enunciado y (en HSK 1) el punto de gramática a la vista. */
function Heading({ question, title, showRule }: { question: Question; title: string; showRule: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-bold tracking-[0.12em] text-(--dim-ctx) uppercase">Gramática · HSK 1 · {TYPE_LABEL[question.item.type]}</p>
      <h1 className="font-display text-[1.75rem] leading-tight font-semibold">{title}</h1>
      {showRule && <span className="self-start rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{question.point.title}</span>}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section aria-label="Frase" className="rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">{children}</section>;
}

function PlayButton({ item }: { item: GrammarItem }) {
  return (
    <Button size="icon-lg" variant="outline" className="shrink-0 rounded-full" aria-label="Oír la frase" onClick={() => speakChinese(sentenceOf(item))}>
      <Volume2 aria-hidden />
    </Button>
  );
}

function ResultPanel({ ok, isLast, onNext, item, miss, open, onOpen }: { ok: boolean; isLast: boolean; onNext: () => void; item: GrammarItem; miss?: string; open: number | null; onOpen: (piece: number | null) => void }) {
  const isOpen = open !== null;
  return (
    <FeedbackPanel result={ok ? "right" : "wrong"} title={ok ? "¡Bien!" : "No era así"} actionLabel={isLast ? "Terminar" : "Siguiente"} onAction={onNext}>
      {/* Con «Descompón» abierto, el porqué largo ya está arriba: el panel deja sitio. */}
      {!isOpen && miss && <p className="mb-1 text-[15px] leading-relaxed">{miss}</p>}
      {!isOpen && <p className="text-[15px] leading-relaxed"><b>Por qué:</b> {item.why}</p>}
      {breakdownOf(item.id) && <Button variant="outline" className={cn("w-full", !isOpen && "mt-3")} aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : keyPiece(item.id))}>{isOpen ? "Cerrar" : "Descompón"}</Button>}
    </FeedbackPanel>
  );
}

/** «Descompón» de la frase, abierto en la pieza `open` (null, cerrado). Se abre desde el panel o tocando una ficha. */
function Descompon({ item, open, onOpen }: { item: GrammarItem; open: number | null; onOpen: (piece: number) => void }) {
  const breakdown = breakdownOf(item.id);
  const box = useRef<HTMLDivElement>(null);
  const isOpen = open !== null;
  // Sale debajo de lo que estaba a la vista: se trae a la pantalla.
  useEffect(() => {
    if (isOpen) box.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [isOpen]);
  if (!breakdown || open === null) return null;
  return <div ref={box} className="scroll-mt-20"><SentenceStructure item={item} breakdown={breakdown} selected={open} onSelect={onOpen} /></div>;
}

/** Ordena ya corregida: primero si estuvo bien, y la estructura solo al pedirla. */
function OrdenaResult({ item, placed, fits, answer, ok, isLast, onNext }: { item: OrdenaItem; placed: { id: number; zh: string }[]; fits: boolean[]; answer: string[]; ok: boolean; isLast: boolean; onNext: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const isOpen = open !== null;
  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="flex-1 font-display text-2xl leading-tight font-semibold">{item.es}</h1>
        <PlayButton item={item} />
      </div>
      <AnswerRow result={ok ? "right" : "wrong"} title={ok ? "Respuesta correcta" : "No era ese orden"} pieces={placed.map((t, i) => ({ zh: t.zh, index: t.id, fits: fits[i] }))} onPick={setOpen} />
      {!ok && !isOpen && <AnswerRow result="right" title="El orden correcto" pieces={answer.map((zh) => ({ zh, index: item.pieces.indexOf(zh), fits: true }))} onPick={setOpen} />}
      <Descompon item={item} open={open} onOpen={setOpen} />
      <div aria-hidden className="flex-1" />
      <FeedbackPanel
        result={ok ? "right" : "wrong"}
        title={ok ? "¡Bien!" : "No era así"}
        note={isOpen ? undefined : <Mixed text={item.why} />}
        secondary={{ label: isOpen ? "Cerrar" : "Descompón", expanded: isOpen, onClick: () => setOpen(isOpen ? null : keyPiece(item.id)) }}
        actionLabel={isLast ? "Terminar" : "Siguiente"}
        onAction={onNext}
      />
    </>
  );
}

// ——— Ordena: fichas exactas; vale cualquiera de los órdenes aceptados. ———
function Ordena({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<OrdenaItem>) {
  const tiles = useMemo(() => item.pieces.map((zh, id) => ({ id, zh, pinyin: item.pinyin[id] })), [item]);
  const mixed = useMemo(() => {
    const rng = seededRng(seedFrom(item.id));
    let m = shuffled(tiles, rng);
    for (let k = 0; k < 8 && item.answers.some((a) => a.every((p, i) => m[i].zh === p)); k++) m = shuffled(tiles, rng);
    return m;
  }, [item, tiles]);
  const [placed, setPlaced] = useState<typeof tiles>([]);
  const check = () => checkOrdena(placed.map((t) => t.zh), item.answers);
  if (answered !== null) return <OrdenaResult item={item} placed={placed} {...check()} isLast={isLast} onNext={onNext} />;

  const bank = mixed.filter((t) => !placed.some((p) => p.id === t.id));
  const tile = (t: (typeof tiles)[number], onClick: () => void, label: string) => (
    <button
      key={t.id}
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2 transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="text-xs text-muted-foreground">{t.pinyin}</span>
      <span lang="zh-Hans" className="font-hanzi text-2xl">{t.zh}</span>
    </button>
  );
  return (
    <>
      <Heading question={question} title="Ordena la frase" showRule />
      <Card>
        <p className="text-xl">{item.es}</p>
      </Card>
      <div aria-label="Tu frase" className="flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-input p-3">
        {placed.length === 0 && <span className="w-full text-center text-sm text-muted-foreground">Toca las palabras en orden</span>}
        {placed.map((t) => tile(t, () => setPlaced(placed.filter((p) => p.id !== t.id)), `Quitar ${t.zh}`))}
        {placed.length > 0 && <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{item.end}</span>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Palabras">{bank.map((t) => tile(t, () => setPlaced([...placed, t]), `Poner ${t.zh}`))}</div>
      {/* Empuja la barra al pie de la pantalla, al alcance del pulgar. */}
      <div aria-hidden className="flex-1" />
      <PracticeActionBar className="justify-center">
        <Button size="lg" className="w-full max-w-sm" disabled={placed.length !== tiles.length} onClick={() => onAnswer(check().ok)}>
          Comprobar
        </Button>
      </PracticeActionBar>
    </>
  );
}

// ——— Elige: dos piezas para el hueco; la mala trae su porqué. ———
function Elige({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<EligeItem>) {
  const [open, setOpen] = useState<number | null>(null);
  const options = useMemo(() => eligeOptions(item, seededRng(seedFrom(item.id))), [item]);
  const [chosen, setChosen] = useState<string | null>(null);
  const checked = answered !== null;
  const gap = item.pieces[item.gap];
  return (
    <>
      <Heading question={question} title="Elige la pieza que falta" showRule={checked} />
      <Card>
        <div className="flex items-start gap-3">
          <p lang="zh-Hans" className="flex-1 font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">
            {item.pieces.slice(0, item.gap).join("")}
            <span className={cn("mx-0.5 inline-block min-w-[1.6em] border-b-2 text-center", checked ? "border-(--dim-ctx) text-(--dim-ctx)" : "border-primary")}>
              {checked ? gap : <><span className="sr-only">hueco</span><span aria-hidden>　</span></>}
            </span>
            {item.pieces.slice(item.gap + 1).join("")}
            {item.end}
          </p>
          {checked && <PlayButton item={item} />}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {pinyinOf(item.pinyin.slice(0, item.gap))}{" "}
          <span className={cn("inline-block min-w-[2.5em] text-center", !checked && "border-b border-muted-foreground/50")}>{checked ? item.pinyin[item.gap] : " "}</span>{" "}
          {pinyinOf(item.pinyin.slice(item.gap + 1))}
        </p>
        <p className="mt-1 text-[15px]">{item.es}</p>
      </Card>
      <ul className="grid grid-cols-2 gap-3">
        {options.map((o) => {
          const state = answerState({ checked, isAnswer: o.ok, chosen: chosen === o.piece });
          return (
            <li key={o.piece}>
              <AnswerOption
                state={state}
                pressed={chosen === o.piece}
                lang="zh-Hans"
                onClick={() => {
                  setChosen(o.piece);
                  onAnswer(o.ok);
                }}
              >
                <AnswerMark state={state} />
                <span lang="zh-Latn" className="text-sm text-muted-foreground">{o.pinyin}</span>
                <span className="font-hanzi text-3xl">{o.piece}</span>
              </AnswerOption>
            </li>
          );
        })}
      </ul>
      {checked && <Descompon item={item} open={open} onOpen={setOpen} />}
      <div aria-hidden className="flex-1" />
      {checked && <ResultPanel ok={answered === true} isLast={isLast} onNext={onNext} item={item} open={open} onOpen={setOpen} miss={answered ? undefined : `«${item.wrong.piece}» no va: ${item.wrong.why}`} />}
    </>
  );
}

// ——— Al revés: se lee el chino y se elige el significado entre tres. ———
function AlReves({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<AlRevesItem>) {
  const [open, setOpen] = useState<number | null>(null);
  const options = useMemo(() => shuffled(item.options, seededRng(seedFrom(item.id))), [item]);
  const [chosen, setChosen] = useState<string | null>(null);
  const checked = answered !== null;
  const wrongPick = checked && !answered ? options.find((o) => o.es === chosen) : undefined;
  return (
    <>
      <Heading question={question} title="¿Qué significa?" showRule />
      <Card>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p lang="zh-Hans" className="font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">{sentenceOf(item)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{pinyinOf(item.pinyin)}</p>
          </div>
          <PlayButton item={item} />
        </div>
      </Card>
      <ul className="flex flex-col gap-3">
        {options.map((o) => {
          const state = answerState({ checked, isAnswer: !!o.ok, chosen: chosen === o.es });
          return (
            <li key={o.es}>
              <AnswerOption
                state={state}
                pressed={chosen === o.es}
                className="items-start px-4 pr-10 text-left"
                onClick={() => {
                  setChosen(o.es);
                  onAnswer(!!o.ok);
                }}
              >
                <AnswerMark state={state} />
                <span className="text-[17px]">{o.es}</span>
              </AnswerOption>
            </li>
          );
        })}
      </ul>
      {checked && <Descompon item={item} open={open} onOpen={setOpen} />}
      <div aria-hidden className="flex-1" />
      {checked && <ResultPanel ok={answered === true} isLast={isLast} onNext={onNext} item={item} open={open} onOpen={setOpen} miss={wrongPick?.why ? `«${wrongPick.es}» no: ${wrongPick.why}` : undefined} />}
    </>
  );
}

// ——— Inicio: nivel y punto. ———
function Setup({ level, onLevel, point, onPoint, onStart }: { level: Level; onLevel: (l: Level) => void; point: string; onPoint: (p: string) => void; onStart: () => void }) {
  const points = pointsOf(level);
  const choice = (selected: boolean) =>
    cn("rounded-xl border-2 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50", selected ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold tracking-[0.14em] text-gold uppercase">Gramática · piloto</p>
        <h1 className="font-display text-3xl font-semibold">Gramática por niveles</h1>
        <p className="text-muted-foreground">
          Tres ejercicios mezclados: <b>Ordena</b> las fichas, <b>Elige</b> la pieza que falta y <b>Al revés</b>, lees el chino y eliges qué
          significa. En HSK 1 todas las fichas van y el pinyin está a la vista.
        </p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Nivel</legend>
        <div className="grid grid-cols-3 gap-2">
          {LEVELS.map((l) => {
            const ready = AVAILABLE_LEVELS.includes(l);
            return (
              <button key={l} type="button" disabled={!ready} aria-pressed={level === l} onClick={() => onLevel(l)} className={cn(choice(level === l), "text-center disabled:cursor-not-allowed disabled:opacity-50")}>
                <span className="block font-semibold">HSK {l}</span>
                <span className="block text-xs text-muted-foreground">{ready ? `${questionsOf(l).length} ejercicios` : "Muy pronto"}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">Punto de gramática</legend>
        <button type="button" aria-pressed={point === "all"} onClick={() => onPoint("all")} className={choice(point === "all")}>
          Todos mezclados
        </button>
        <div className="grid gap-2 sm:grid-cols-2">
          {points.map((p) => (
            <button key={p.id} type="button" aria-pressed={point === p.id} onClick={() => onPoint(p.id)} className={cn(choice(point === p.id), "text-sm")}>
              {p.title}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-muted-foreground">Contenido en borrador, sin revisar por la profesora. No se guarda nada.</p>
      <Button size="lg" onClick={onStart}>Empezar</Button>
    </main>
  );
}

function Finished({ results, onAgain, onRetry, onSetup }: { results: Result[]; onAgain: () => void; onRetry: (qs: Question[]) => void; onSetup: () => void }) {
  const right = results.filter((r) => r.ok).length;
  const missed = results.filter((r) => !r.ok);
  const ordered = [...missed, ...results.filter((r) => r.ok)];
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-semibold">¡Práctica completada!</h1>
      <p className="text-lg"><b>{right}</b> de {results.length} bien</p>
      <ul className="flex flex-col gap-2">
        {ordered.map(({ question: { item, point }, ok }) => (
          <li key={item.id} className={cn("flex items-start gap-3 rounded-xl border p-3", ok ? "border-border bg-card" : ANSWER_TONE.wrong.surface)}>
            <span className={cn("mt-1 flex size-6 shrink-0 items-center justify-center rounded-full", ok ? ANSWER_TONE.right.solid : ANSWER_TONE.wrong.solid)} aria-hidden>
              {ok ? <Check className="size-4" /> : <X className="size-4" />}
            </span>
            <div className="min-w-0">
              <p lang="zh-Hans" className="font-hanzi text-xl">{sentenceOf(item)}</p>
              <p className="text-sm text-muted-foreground">{item.es} · {TYPE_LABEL[item.type]} · {point.title}</p>
              <span className="sr-only">{ok ? "bien" : "fallada"}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        {missed.length > 0 && (
          <Button size="lg" onClick={() => onRetry(missed.map((r) => r.question))}>
            <RotateCcw aria-hidden /> Repasar {missed.length} {missed.length === 1 ? "frase" : "frases"}
          </Button>
        )}
        <Button size="lg" variant={missed.length > 0 ? "outline" : "default"} onClick={onAgain}>Otras 10 frases</Button>
        <Button size="lg" variant="ghost" onClick={onSetup}>Cambiar nivel o punto</Button>
      </div>
    </main>
  );
}
