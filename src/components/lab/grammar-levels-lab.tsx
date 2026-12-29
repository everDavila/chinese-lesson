"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronLeft, RotateCcw, Volume2, X } from "lucide-react";
import { GrammarEntry, GrammarTopic } from "@/components/lab/grammar-entry";
import { grammarProgressStore } from "@/components/lab/grammar-progress-store";
import { Button } from "@/components/ui/button";
import { FeedbackPanel } from "@/components/student/feedback-panel";
import { AnswerMark, AnswerOption, answerState } from "@/components/student/practice/answer-option";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { ContinueClass, useClassFlow } from "@/components/student/practice/class-flow";
import { ResultsLayout } from "@/components/student/practice/practice-results";
import { PracticeActionBar, PracticeFrame, PracticeHeader } from "@/components/student/practice/practice-shell";
import { AnswerRow, Mixed, SentenceStructure } from "@/components/student/practice/sentence-structure";
import { ToneText } from "@/components/student/tone-text";
import { usePracticeClock } from "@/components/student/use-practice-clock";
import { recordSessionTime } from "@/actions/student";
import type { ErrorKind } from "@/lib/answer-memory";
import type { Gloss } from "@/lib/class-data";
import {
  LADDER,
  TYPE_LABEL,
  buildSession,
  checkBanco,
  checkOrdena,
  eligeOptions,
  errorSentence,
  pinyinOf,
  questionsOf,
  sentenceOf,
  trapsOf,
  type AlRevesItem,
  type BancoItem,
  type EligeItem,
  type ErrorItem,
  type GrammarItem,
  type Level,
  type OrdenaItem,
  type PracticeItem,
  type Question,
  type TransformaItem,
} from "@/lib/grammar-levels";
import { nextTopic, parseStep, stepHash, topicCard, type FamilyId, type Step, type Topic } from "@/lib/grammar-topics";
import { noteHomeChange } from "@/lib/home-freshness";
import { enqueueAnswer } from "@/lib/outbox";
import { seedFrom, seededRng, shuffled } from "@/lib/pairing";
import { breakdownOf, keyPiece } from "@/lib/sentence-breakdown";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// Piloto «Gramática por niveles» (/lab/gramatica-niveles) sobre contenido/gramatica/hsk-<n>.json
// (en borrador: por eso solo en /lab). La escalera sale de LADDER: HSK 1 con fichas exactas, pinyin y
// regla a la vista; HSK 2 suma una ficha que sobra (y se avisa), Encuentra el error y Transforma;
// HSK 3 suma Banco de palabras, 2–3 fichas que sobran sin decir cuántas, y oculta pinyin y regla
// hasta responder (mantener una ficha la hace sonar). En Elige la regla sale al responder, porque su
// título nombra la pieza; en «Todo mezclado», siempre al responder. Se entra por temas (grammar-entry.tsx)
// y el avance por tema se guarda solo en el navegador (grammar-progress-store.ts).
// El laboratorio no guarda nada más; dentro de «Clase de hoy» (ClassGrammar), cada respuesta va a la memoria.

const SIZE = 10;
const HOLD_MS = 450;
type Result = { question: Question; ok: boolean };
/** Qué se practica. Solo la tanda de un tema cuenta como avance: ni la mezcla ni el repaso de lo fallado. */
type Mode = "topic" | "mixed" | "retry";

/**
 * Lista, tema y práctica son pasos del historial: el botón Atrás vuelve al anterior en vez de salir del
 * piloto. `labStep` dice a cuántos pasos quedó la lista. Los botones de volver usan el mismo historial.
 */
const depth = (): number => (window.history.state as { labStep?: number } | null)?.labStep ?? 0;
function writeStep(step: Step, how: "push" | "replace", at = how === "push" ? depth() + 1 : depth()) {
  const url = window.location.pathname + window.location.search + stepHash(step);
  window.history[how === "push" ? "pushState" : "replaceState"]({ ...window.history.state, labStep: at }, "", url);
}

/** En «Todo mezclado» el tema se dice al responder: reconocerlo es parte del ejercicio. */
const RuleHidden = createContext(false);

export function GrammarLevelsLab() {
  const { level, progress } = useSyncExternalStore(grammarProgressStore.subscribe, grammarProgressStore.getSnapshot, grammarProgressStore.getServerSnapshot);
  const [topic, setTopic] = useState<Topic | null>(null);
  // null: abierta solo la familia del tema que sigue.
  const [families, setFamilies] = useState<FamilyId[] | null>(null);
  const [mode, setMode] = useState<Mode>("topic");
  const [session, setSession] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [round, setRound] = useState(0);
  const [answered, setAnswered] = useState<boolean | null>(null);

  // Dónde estaba la lista, para volver al mismo sitio.
  const listY = useRef(0);

  useEffect(() => {
    window.scrollTo({ top: session || topic ? 0 : listY.current });
  }, [index, session, topic]);

  /** Muestra lo que dice la dirección. Una práctica no se retoma: se cae a su tema, o a la lista. */
  const syncStep = useCallback(() => {
    const step = parseStep(window.location.hash);
    if (step.practicing) writeStep({ topic: step.topic, practicing: false }, "replace");
    if (step.topic) grammarProgressStore.setLevel(step.topic.level);
    setSession(null);
    setTopic(step.topic);
  }, []);

  useEffect(() => {
    // Al entrar directo a un tema (enlace), se pone la lista debajo para que Atrás lleve a ella.
    const { topic: linked } = parseStep(window.location.hash);
    if (linked && depth() === 0) {
      writeStep({ topic: null, practicing: false }, "replace");
      writeStep({ topic: linked, practicing: false }, "push");
    }
    if (window.location.hash) queueMicrotask(syncStep);
    window.addEventListener("popstate", syncStep);
    return () => window.removeEventListener("popstate", syncStep);
  }, [syncStep]);

  const start = (items: Question[], m: Mode) => {
    setMode(m);
    setSession(items);
    setIndex(0);
    setResults([]);
    setAnswered(null);
    setRound((r) => r + 1);
  };
  const startTopic = (t: Topic) => {
    writeStep({ topic: t, practicing: true }, "push");
    start(buildSession(topicCard(t).questions, SIZE, Math.random), "topic");
  };
  const startMixed = () => {
    if (!session) listY.current = window.scrollY;
    // Desde el final de otra práctica ocupa su lugar: Atrás no pasa por prácticas ya hechas.
    writeStep({ topic: null, practicing: true }, session ? "replace" : "push");
    setTopic(null);
    start(buildSession(questionsOf(level), SIZE, Math.random), "mixed");
  };
  const openTopic = (t: Topic) => {
    if (!session && !topic) listY.current = window.scrollY;
    writeStep({ topic: t, practicing: false }, session ? "replace" : "push");
    if (t.level !== level) grammarProgressStore.setLevel(t.level); // las familias abiertas se quedan: Atrás vuelve a ellas
    setSession(null);
    setTopic(t);
  };
  // `popstate` hace el resto (syncStep).
  const openList = () => window.history.go(-depth());

  if (!session && topic) return <GrammarTopic topic={topic} size={Math.min(SIZE, topicCard(topic).questions.length)} onBack={openList} onTopic={openTopic} onPractice={() => startTopic(topic)} />;
  if (!session) {
    const open = families ?? [nextTopic(level, progress).topic.family];
    return (
      <GrammarEntry
        level={level}
        onLevel={(l) => {
          grammarProgressStore.setLevel(l);
          setFamilies(null);
        }}
        progress={progress}
        openFamilies={open}
        onToggle={(f) => setFamilies(open.includes(f) ? open.filter((x) => x !== f) : [...open, f])}
        onTopic={openTopic}
        onMixed={startMixed}
      />
    );
  }
  if (index >= session.length)
    return (
      <Finished
        key={round}
        results={results}
        topic={topic}
        level={level}
        next={nextTopic(level, progress)}
        onRetry={(qs) => start(qs, "retry")}
        onMixed={startMixed}
        onTopic={openTopic}
        onList={openList}
      />
    );

  const question = session[index];
  const { item } = question;
  const isLast = index === session.length - 1;
  const next = () => {
    const all = [...results, { question, ok: answered === true }];
    setResults(all);
    if (isLast && mode === "topic" && topic) {
      grammarProgressStore.record(topic.key, all.filter((r) => r.ok).length, all.length);
      setFamilies(null);
      listY.current = 0; // la lista cambia: se vuelve arriba, a lo que sigue
    }
    setAnswered(null);
    setIndex((i) => i + 1);
  };
  const key = `${round}-${index}-${item.id}`;
  const props = { onAnswer: setAnswered, answered, question, isLast, onNext: next };

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 sm:px-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold tracking-[0.14em] text-gold uppercase">
            <Button variant="ghost" className="-ml-2.5 text-sm tracking-normal text-muted-foreground normal-case" onClick={() => window.history.back()}>
              <ChevronLeft aria-hidden /> Salir
            </Button>
            <span className="tabular-nums">{String(index + 1).padStart(2, "0")} / {session.length}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={session.length} aria-valuenow={index + 1}>
            <div className="h-full bg-(--dim-ctx) transition-[width]" style={{ width: `${((index + 1) / session.length) * 100}%` }} />
          </div>
        </div>
        <RuleHidden value={!topic && answered === null}>
          <Exercise key={key} {...props} />
        </RuleHidden>
      </main>
    </div>
  );
}

/** El ejercicio en marcha, según el tipo. */
function Exercise({ question, ...props }: Omit<ExerciseProps<PracticeItem>, "item">) {
  const { item } = question;
  if (item.type === "ordena" || item.type === "transforma") return <Ordena item={item} question={question} {...props} />;
  if (item.type === "elige") return <Elige item={item} question={question} {...props} />;
  if (item.type === "al-reves") return <AlReves item={item} question={question} {...props} />;
  if (item.type === "error") return <Encuentra item={item} question={question} {...props} />;
  return <Banco item={item} question={question} {...props} />;
}

const MISS_KIND = { ordena: "order", elige: "incorrect", "al-reves": "meaning", error: "incorrect", transforma: "order", banco: "incorrect" } as const satisfies Record<PracticeItem["type"], ErrorKind>;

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

type ExerciseProps<T extends PracticeItem> = {
  item: T;
  question: Question;
  answered: boolean | null;
  onAnswer: (ok: boolean) => void;
  isLast: boolean;
  onNext: () => void;
};

/** Modo, enunciado y el punto de gramática, a la vista según el nivel (o ya respondido). */
function Heading({ question, title, showRule }: { question: Question; title: string; showRule: boolean }) {
  const hidden = useContext(RuleHidden);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-xs font-bold tracking-[0.12em] text-(--dim-ctx) uppercase">Gramática · HSK {question.level} · {TYPE_LABEL[question.item.type]}</p>
      <h1 className="font-display text-[1.75rem] leading-tight font-semibold">{title}</h1>
      {showRule && !hidden && <span className="self-start rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{question.point.title}</span>}
    </div>
  );
}

/** El aviso de fichas que sobran (HSK 2 dice cuántas; HSK 3 no) y, sin pinyin, cómo oír una ficha. */
function TileHints({ level, traps }: { level: Level; traps: boolean }) {
  const { trapsHint, pinyin } = LADDER[level];
  const hints = [traps && trapsHint, !pinyin && "Mantén una ficha para oírla"].filter(Boolean);
  if (!hints.length) return null;
  return <p className="-mt-1 text-center text-sm text-muted-foreground">{hints.join(" · ")}</p>;
}

function Card({ children, label = "Frase" }: { children: React.ReactNode; label?: string }) {
  return <section aria-label={label} className="rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">{children}</section>;
}

function PlayButton({ text, label = "Oír la frase" }: { text: string; label?: string }) {
  return (
    <Button size="icon-lg" variant="outline" className="shrink-0 rounded-full" aria-label={label} onClick={() => speakChinese(text)}>
      <Volume2 aria-hidden />
    </Button>
  );
}

/**
 * Una ficha de hanzi. Tocar hace `onClick`; mantenerla presionada la hace sonar (sin pinyin, en
 * HSK 3, es la forma de saber cómo se lee) y ese toque ya no cuenta como clic.
 */
function Tile({ zh, pinyin, showPinyin, onClick, disabled, label, fit, className }: { zh: string; pinyin: string; showPinyin: boolean; onClick: () => void; disabled?: boolean; label: string; fit?: boolean; className?: string }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const tone = fit === undefined ? null : ANSWER_TONE[fit ? "right" : "wrong"];
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      onPointerDown={() => {
        held.current = false;
        stop();
        timer.current = setTimeout(() => {
          held.current = true;
          speakChinese(zh);
        }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) {
          held.current = false;
          return;
        }
        onClick();
      }}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "relative flex min-h-14 min-w-14 touch-manipulation flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2 transition-colors select-none [-webkit-touch-callout:none] hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-100",
        tone?.surface,
        className,
      )}
    >
      {tone && (
        <span aria-hidden className={cn("absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full", tone.solid)}>
          {fit ? <Check className="size-3.5" /> : <X className="size-3.5" />}
        </span>
      )}
      {showPinyin && <span className="text-xs text-muted-foreground">{pinyin}</span>}
      <span lang="zh-Hans" className="font-hanzi text-2xl">{zh}</span>
    </button>
  );
}

function ResultPanel({ ok, isLast, onNext, item, miss = [], open = null, onOpen }: { ok: boolean; isLast: boolean; onNext: () => void; item: PracticeItem; miss?: string[]; open?: number | null; onOpen?: (piece: number | null) => void }) {
  const isOpen = open !== null;
  return (
    <FeedbackPanel result={ok ? "right" : "wrong"} title={ok ? "¡Bien!" : "No era así"} actionLabel={isLast ? "Terminar" : "Siguiente"} onAction={onNext}>
      {/* Con «Descompón» abierto, el porqué largo ya está arriba: el panel deja sitio. */}
      {!isOpen && miss.map((m) => <p key={m} className="mb-1 text-[15px] leading-relaxed">{m}</p>)}
      {!isOpen && <p className="text-[15px] leading-relaxed"><b>Por qué:</b> {item.why}</p>}
      {onOpen && breakdownOf(item.id) && <Button variant="outline" className={cn("w-full", !isOpen && "mt-3")} aria-expanded={isOpen} onClick={() => onOpen(isOpen ? null : keyPiece(item.id))}>{isOpen ? "Cerrar" : "Descompón"}</Button>}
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

/**
 * Ordena y Transforma ya corregidas: primero si estuvo bien, y la estructura solo al pedirla. Una ficha que
 * sobra no es de la frase: no se explica al tocarla, su porqué va en el panel. Sin «Descompón» (HSK 2 y 3),
 * el pinyin sale en una línea.
 */
function OrdenaResult({ item, question, placed, result, isLast, onNext }: { item: OrdenaItem | TransformaItem; question: Question; placed: { id: number; zh: string }[]; result: ReturnType<typeof checkOrdena>; isLast: boolean; onNext: () => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const isOpen = open !== null;
  const { ok, answer, fits, usedTraps, missing } = result;
  const explains = !!breakdownOf(item.id);
  const onPick = explains ? setOpen : undefined;
  const miss = ok ? [] : usedTraps.length ? usedTraps.map((t) => `«${t.piece}» sobra: ${t.why}`) : missing.length ? [`Te faltó ${missing.map((p) => `«${p}»`).join(", ")}.`] : [];
  return (
    <>
      <span className="self-start rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{question.point.title}</span>
      {item.type === "transforma" && <p className="-mb-2 text-[15px] text-muted-foreground">{item.task}: <span lang="zh-Hans" className="font-hanzi text-[1.1em]">{sentenceOf(item.from)}</span></p>}
      <div className="flex items-center gap-3">
        <h1 className="flex-1 font-display text-2xl leading-tight font-semibold">{item.es}</h1>
        <PlayButton text={sentenceOf(item)} />
      </div>
      <AnswerRow result={ok ? "right" : "wrong"} title={ok ? "Respuesta correcta" : usedTraps.length || missing.length ? "No era esa frase" : "No era ese orden"} pieces={placed.map((t, i) => ({ zh: t.zh, index: t.id < item.pieces.length ? t.id : null, fits: fits[i] }))} onPick={onPick} />
      {!ok && !isOpen && <AnswerRow result="right" title={usedTraps.length || missing.length ? "La frase correcta" : "El orden correcto"} pieces={answer.map((zh) => ({ zh, index: item.pieces.indexOf(zh), fits: true }))} onPick={onPick} />}
      {!explains && <p lang="zh-Latn" className="text-[15px] text-muted-foreground">{pinyinOf(answer.map((zh) => item.pinyin[item.pieces.indexOf(zh)]))}</p>}
      <Descompon item={item} open={open} onOpen={setOpen} />
      <div aria-hidden className="flex-1" />
      <FeedbackPanel
        result={ok ? "right" : "wrong"}
        title={ok ? "¡Bien!" : "No era así"}
        note={isOpen ? undefined : <Mixed text={item.why} />}
        secondary={explains ? { label: isOpen ? "Cerrar" : "Descompón", expanded: isOpen, onClick: () => setOpen(isOpen ? null : keyPiece(item.id)) } : undefined}
        actionLabel={isLast ? "Terminar" : "Siguiente"}
        onAction={onNext}
      >
        {!isOpen && miss.length > 0 && miss.map((m) => <p key={m} className="text-[15px] leading-relaxed"><Mixed text={m} /></p>)}
      </FeedbackPanel>
    </>
  );
}

/** La frase correcta en fichas, con pinyin de colores. Con «Descompón», tocar una ficha la explica. */
function Answer({ item, pieces, label = "Era así", onOpen }: { item: GrammarItem; pieces: string[]; label?: string; onOpen?: (piece: number) => void }) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <p className="text-xs font-semibold tracking-[0.12em] text-tone-2 uppercase">{label}</p>
      <div className={cn("flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 p-3", ANSWER_TONE.right.surface)}>
        {pieces.map((zh, i) => (
          <button
            key={i}
            type="button"
            disabled={!onOpen}
            aria-label={onOpen ? `${zh}. Ver qué hace` : undefined}
            onClick={() => onOpen?.(item.pieces.indexOf(zh))}
            className="flex min-h-14 min-w-14 flex-col items-center justify-center rounded-xl border-2 border-border bg-card px-3 py-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none enabled:hover:bg-muted"
          >
            <ToneText pinyin={item.pinyin[item.pieces.indexOf(zh)]} colored className="text-xs" />
            <span lang="zh-Hans" className="font-hanzi text-2xl">{zh}</span>
          </button>
        ))}
        <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{item.end}</span>
        <span className="ml-auto"><PlayButton text={sentenceOf(item)} /></span>
      </div>
    </section>
  );
}

// ——— Ordena y Transforma: fichas para tocar en orden; las trampas se quedan fuera. ———
function Ordena({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<OrdenaItem | TransformaItem>) {
  const ladder = LADDER[question.level];
  const traps = useMemo(() => trapsOf(item), [item]);
  const tiles = useMemo(
    () => [...item.pieces.map((zh, i) => ({ zh, pinyin: item.pinyin[i] })), ...traps.map((t) => ({ zh: t.piece, pinyin: t.pinyin }))].map((t, id) => ({ ...t, id })),
    [item, traps],
  );
  const mixed = useMemo(() => {
    const rng = seededRng(seedFrom(item.id));
    let m = shuffled(tiles, rng);
    for (let k = 0; k < 8 && item.answers.some((a) => a.every((p, i) => m[i].zh === p)); k++) m = shuffled(tiles, rng);
    return m;
  }, [item, tiles]);
  const [placed, setPlaced] = useState<typeof tiles>([]);
  const check = () => checkOrdena(placed.map((t) => t.zh), item.answers, traps);
  if (answered !== null) return <OrdenaResult item={item} question={question} placed={placed} result={check()} isLast={isLast} onNext={onNext} />;

  const bank = mixed.filter((t) => !placed.some((p) => p.id === t.id));
  const ready = traps.length ? placed.length >= 2 : placed.length === tiles.length;
  const tile = (t: (typeof tiles)[number], onClick: () => void, label: string) => (
    <Tile key={t.id} zh={t.zh} pinyin={t.pinyin} showPinyin={ladder.pinyin} onClick={onClick} label={label} />
  );
  return (
    <>
      <Heading question={question} title={item.type === "transforma" ? item.task : "Ordena la frase"} showRule={ladder.rule} />
      {item.type === "transforma" ? (
        <Card label="Frase de partida">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p lang="zh-Hans" className="font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">{sentenceOf(item.from)}</p>
              {ladder.pinyin && <p className="mt-1 text-sm text-muted-foreground">{pinyinOf(item.from.pinyin)}</p>}
              <p className="mt-1 text-[15px]">{item.from.es}</p>
            </div>
            <PlayButton text={sentenceOf(item.from)} label="Oír la frase de partida" />
          </div>
        </Card>
      ) : (
        <Card>
          <p className="text-xl">{item.es}</p>
        </Card>
      )}
      <div aria-label="Tu frase" className="flex min-h-20 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-input p-3">
        {placed.length === 0 && <span className="w-full text-center text-sm text-muted-foreground">Toca las palabras en orden</span>}
        {placed.map((t) => tile(t, () => setPlaced(placed.filter((p) => p.id !== t.id)), `Quitar ${t.zh}`))}
        {placed.length > 0 && <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{item.end}</span>}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Palabras">{bank.map((t) => tile(t, () => setPlaced([...placed, t]), `Poner ${t.zh}`))}</div>
      <TileHints level={question.level} traps={traps.length > 0} />
      {/* Empuja la barra al pie de la pantalla, al alcance del pulgar. */}
      <div aria-hidden className="flex-1" />
      <PracticeActionBar className="justify-center">
        <Button size="lg" className="w-full max-w-sm" disabled={!ready} onClick={() => onAnswer(check().ok)}>
          Comprobar
        </Button>
      </PracticeActionBar>
    </>
  );
}

// ——— Elige: dos piezas para el hueco; la mala trae su porqué. ———
function Elige({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<EligeItem>) {
  const ladder = LADDER[question.level];
  const [open, setOpen] = useState<number | null>(null);
  const options = useMemo(() => eligeOptions(item, seededRng(seedFrom(item.id))), [item]);
  const [chosen, setChosen] = useState<string | null>(null);
  const checked = answered !== null;
  const showPinyin = ladder.pinyin || checked;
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
          {checked && <PlayButton text={sentenceOf(item)} />}
        </div>
        {showPinyin && (
          <p className="mt-1 text-sm text-muted-foreground">
            {pinyinOf(item.pinyin.slice(0, item.gap))}{" "}
            <span className={cn("inline-block min-w-[2.5em] text-center", !checked && "border-b border-muted-foreground/50")}>{checked ? item.pinyin[item.gap] : " "}</span>{" "}
            {pinyinOf(item.pinyin.slice(item.gap + 1))}
          </p>
        )}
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
                {showPinyin && <span lang="zh-Latn" className="text-sm text-muted-foreground">{o.pinyin}</span>}
                <span className="font-hanzi text-3xl">{o.piece}</span>
              </AnswerOption>
            </li>
          );
        })}
      </ul>
      {checked && <Descompon item={item} open={open} onOpen={setOpen} />}
      <div aria-hidden className="flex-1" />
      {checked && <ResultPanel ok={answered === true} isLast={isLast} onNext={onNext} item={item} open={open} onOpen={setOpen} miss={answered ? [] : [`«${item.wrong.piece}» no va: ${item.wrong.why}`]} />}
    </>
  );
}

// ——— Al revés: se lee el chino y se elige el significado entre tres. ———
function AlReves({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<AlRevesItem>) {
  const ladder = LADDER[question.level];
  const [open, setOpen] = useState<number | null>(null);
  const options = useMemo(() => shuffled(item.options, seededRng(seedFrom(item.id))), [item]);
  const [chosen, setChosen] = useState<string | null>(null);
  const checked = answered !== null;
  const wrongPick = checked && !answered ? options.find((o) => o.es === chosen) : undefined;
  return (
    <>
      <Heading question={question} title="¿Qué significa?" showRule={ladder.rule || checked} />
      <Card>
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p lang="zh-Hans" className="font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">{sentenceOf(item)}</p>
            {(ladder.pinyin || checked) && <p className="mt-1 text-sm text-muted-foreground">{pinyinOf(item.pinyin)}</p>}
          </div>
          <PlayButton text={sentenceOf(item)} />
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
      {checked && <ResultPanel ok={answered === true} isLast={isLast} onNext={onNext} item={item} open={open} onOpen={setOpen} miss={wrongPick?.why ? [`«${wrongPick.es}» no: ${wrongPick.why}`] : []} />}
    </>
  );
}

// ——— Encuentra el error: la frase en fichas con una pieza mal o de más; se toca esa. ———
function Encuentra({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<ErrorItem>) {
  const ladder = LADDER[question.level];
  const shown = useMemo(() => errorSentence(item), [item]);
  const [picked, setPicked] = useState<number | null>(null);
  const checked = answered !== null;
  const { kind, piece, why } = item.error;
  const verdict = `«${piece}» ${kind === "extra" ? "sobraba" : "estaba mal"}: ${why}`;
  return (
    <>
      <Heading question={question} title="Toca la pieza que está mal" showRule={ladder.rule || checked} />
      <Card>
        <p className="text-xl">{item.es}</p>
      </Card>
      <div aria-label="Frase con un error" className="flex flex-wrap items-center gap-2">
        {shown.pieces.map((zh, i) => {
          const isError = i === shown.wrongAt;
          return (
            <Tile
              key={i}
              zh={zh}
              pinyin={shown.pinyin[i]}
              showPinyin={ladder.pinyin || checked}
              onClick={() => {
                setPicked(i);
                onAnswer(isError);
              }}
              disabled={checked}
              label={checked ? `${zh}${isError ? ": era esta" : i === picked ? ": esta estaba bien" : ""}` : `Esta está mal: ${zh}`}
              // Ya respondida: la pieza mal se marca como la respuesta; la que tocaste por error, en rojo.
              fit={checked && (isError || i === picked) ? isError : undefined}
              className={checked && isError ? "line-through decoration-2" : undefined}
            />
          );
        })}
        <span lang="zh-Hans" className="font-hanzi text-2xl text-muted-foreground">{item.end}</span>
      </div>
      {!checked && <TileHints level={question.level} traps={false} />}
      {checked && <Answer item={item} pieces={item.pieces} label="Bien dicha" />}
      <div aria-hidden className="flex-1" />
      {checked && <ResultPanel ok={answered === true} isLast={isLast} onNext={onNext} item={item} miss={[verdict]} />}
    </>
  );
}

// ——— Banco de palabras: tres frases seguidas, un hueco cada una; de cinco palabras sobran dos. ———
function Banco({ item, question, answered, onAnswer, isLast, onNext }: ExerciseProps<BancoItem>) {
  const ladder = LADDER[question.level];
  const bank = useMemo(() => shuffled(item.bank, seededRng(seedFrom(item.id))), [item]);
  const [chosen, setChosen] = useState<(string | null)[]>(() => item.sentences.map(() => null));
  const [active, setActive] = useState(0);
  const checked = answered !== null;
  const result = checked ? checkBanco(item, chosen) : null;
  const place = (piece: string) => {
    const next = [...chosen];
    const at = next[active] === null ? active : next.indexOf(null);
    if (at === -1) return;
    next[at] = piece;
    setChosen(next);
    // Sigue al próximo hueco vacío (primero hacia abajo).
    const after = next.findIndex((c, i) => c === null && i > at);
    setActive(after !== -1 ? after : Math.max(0, next.indexOf(null)));
  };
  const miss = result ? result.perGap.flatMap((g, i) => (g.ok ? [] : [`Frase ${i + 1}: iba «${g.answer}»${g.why ? `. ${g.why}` : "."}`])) : [];
  return (
    <>
      <Heading question={question} title="Completa con el banco" showRule={ladder.rule || checked} />
      <Card label="Texto">
        <ol className="flex flex-col gap-3">
          {item.sentences.map((s, i) => {
            const g = result?.perGap[i];
            const tone = g ? ANSWER_TONE[g.ok ? "right" : "wrong"] : null;
            return (
              <li key={i} className="flex flex-col gap-0.5">
                <p lang="zh-Hans" className="font-hanzi text-[1.6rem] leading-snug text-hanzi-ink">
                  {s.pieces.slice(0, s.gap).join("")}
                  <button
                    type="button"
                    disabled={checked}
                    onClick={() => {
                      if (chosen[i] !== null) setChosen(chosen.map((c, k) => (k === i ? null : c)));
                      setActive(i);
                    }}
                    aria-label={chosen[i] ? `Hueco ${i + 1}: ${chosen[i]}. Quitar` : `Hueco ${i + 1}, vacío`}
                    aria-pressed={!checked && active === i}
                    className={cn(
                      "mx-0.5 inline-block min-w-[2.2em] rounded-md border-b-2 px-1 text-center align-baseline transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      !checked && (active === i ? "border-primary bg-primary/10" : "border-muted-foreground/50"),
                      tone?.surface,
                    )}
                  >
                    {chosen[i] ?? <span aria-hidden>　</span>}
                  </button>
                  {s.pieces.slice(s.gap + 1).join("")}
                  {s.end}
                </p>
                {checked && <p className="text-sm text-muted-foreground">{pinyinOf(s.pinyin)}</p>}
                <p className="text-[15px] text-muted-foreground">{s.es}</p>
              </li>
            );
          })}
        </ol>
        {checked && <div className="mt-3 flex justify-end"><PlayButton text={sentenceOf(item)} label="Oír el texto" /></div>}
      </Card>
      {!checked && (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Banco de palabras">
            {bank.map((b) => {
              const used = chosen.includes(b.piece);
              return <Tile key={b.piece} zh={b.piece} pinyin={b.pinyin} showPinyin={ladder.pinyin} onClick={() => place(b.piece)} disabled={used} label={`Poner ${b.piece}`} className={used ? "invisible" : undefined} />;
            })}
          </div>
          <TileHints level={question.level} traps={false} />
        </>
      )}
      <div aria-hidden className="flex-1" />
      {!checked && (
        <PracticeActionBar className="justify-center">
          <Button size="lg" className="w-full max-w-sm" disabled={chosen.includes(null)} onClick={() => onAnswer(checkBanco(item, chosen).ok)}>
            Comprobar
          </Button>
        </PracticeActionBar>
      )}
      {checked && result && <ResultPanel ok={result.ok} isLast={isLast} onNext={onNext} item={item} miss={miss} />}
    </>
  );
}

function Finished({ results, topic, level, next, onRetry, onMixed, onTopic, onList }: {
  results: Result[];
  /** El tema practicado; null si fue «Todo mezclado». */
  topic: Topic | null;
  level: Level;
  next: { topic: Topic; review: boolean };
  onRetry: (qs: Question[]) => void;
  onMixed: () => void;
  onTopic: (t: Topic) => void;
  onList: () => void;
}) {
  const missed = results.filter((r) => !r.ok);
  const ordered = [...missed, ...results.filter((r) => r.ok)];
  // Con todo el nivel practicado, «lo que sigue» puede ser el tema recién hecho: ahí toca mezclar.
  const follow = next.topic.key === topic?.key ? null : next;
  return (
    <ResultsLayout
      summary={`${results.length - missed.length} de ${results.length} a la primera`}
      detail={topic?.title ?? `HSK ${level}, todo mezclado`}
      bar={
        <>
          {missed.length > 0 && (
            <Button size="lg" onClick={() => onRetry(missed.map((r) => r.question))}>
              <RotateCcw aria-hidden /> Repasar {missed.length} {missed.length === 1 ? "frase" : "frases"}
            </Button>
          )}
          {topic && follow ? (
            <Button size="lg" variant={missed.length ? "outline" : "default"} onClick={() => onTopic(follow.topic)}>{follow.review ? "Repasar otro tema" : "Siguiente tema"}</Button>
          ) : (
            <Button size="lg" variant={missed.length ? "outline" : "default"} onClick={onMixed}>{topic ? "Todo mezclado" : "Otras 10 mezcladas"}</Button>
          )}
        </>
      }
    >
      {topic && follow && (
        <p className="rounded-2xl border border-border bg-card px-4 py-3">
          <span className="block text-sm text-muted-foreground">{follow.review ? "El que más te costó" : "Sigue con"}</span>
          <span className="font-semibold">{follow.topic.title}</span>
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {ordered.map(({ question: { item, point }, ok }) => (
          <li key={item.id} className={cn("flex items-start gap-3 rounded-xl border p-3", ok ? "border-border bg-card" : ANSWER_TONE.wrong.surface)}>
            <span className={cn("mt-1 flex size-6 shrink-0 items-center justify-center rounded-full", ok ? ANSWER_TONE.right.solid : ANSWER_TONE.wrong.solid)} aria-hidden>
              {ok ? <Check className="size-4" /> : <X className="size-4" />}
            </span>
            <div className="min-w-0">
              <p lang="zh-Hans" className="font-hanzi text-xl">{sentenceOf(item)}</p>
              <p className="text-sm text-muted-foreground">{item.es} · {TYPE_LABEL[item.type]}{!topic && ` · ${point.title}`}</p>
              <span className="sr-only">{ok ? "bien" : "fallada"}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" variant="ghost" onClick={onList}>Todos los temas</Button>
        {topic && follow && <Button size="lg" variant="ghost" onClick={onMixed}>Todo mezclado</Button>}
      </div>
    </ResultsLayout>
  );
}
