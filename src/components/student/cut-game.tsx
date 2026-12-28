"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Info, Lightbulb, RotateCcw, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { checkCuts, parseCuts, plainText, type CutQuestion, type CutResult } from "@/lib/cuts";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ResultsLayout } from "./practice/practice-results";
import { PracticeActionBar, PracticeBody, PracticeHeader } from "./practice/practice-shell";

// «Reconoce las palabras» (BRIEF-RECONOCE-LAS-PALABRAS.md): la oración es un solo bloque, sin pinyin ni traducción, y se
// parte tocando entre los caracteres. Nada se mueve al separar: cada carácter ocupa siempre lo mismo. La corrección sale
// debajo de la oración, con cada palabra y su significado; los cortes discutibles valen siempre y se dice.

const ROUND = 8;

/** Lo que pasó con una oración: el primer intento manda en el resumen. */
type Outcome = { first: CutResult; clean: boolean; solved: boolean };

/** Acertar con pista no es fallar, pero tampoco cuenta como a la primera. */
const stepOf = (o: Outcome) => (o.first.ok && !o.clean ? "partial" : o.first.grade);

export function CutGame({ level, questions, next }: { level: number; /** Ya barajadas; se juegan de ocho en ocho. */ questions: readonly CutQuestion[]; next?: { href: string; label: string } }) {
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const [checked, setChecked] = useState(false);
  const [hinted, setHinted] = useState(false);
  const [outcomes, setOutcomes] = useState<readonly Outcome[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const review = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const list = questions.slice(round * ROUND, (round + 1) * ROUND);
  const question = list[index];

  useEffect(() => stopChinese, []);
  // El botón pulsado desaparece: el foco va a la corrección o de vuelta a la oración. Desde la primera corrección, la
  // página baja hasta el ejercicio para que la oración y su corrección se vean juntas.
  useEffect(() => {
    if (index === 0 && !checked && !started.current) return;
    started.current = true;
    (checked ? review : board).current?.focus({ preventScroll: true });
    frame.current?.scrollIntoView({ block: "start" });
  }, [index, checked]);

  if (!question) {
    const again = () => {
      started.current = false;
      setRound((round + 1) * ROUND < questions.length ? round + 1 : 0);
      setIndex(0);
      setOutcomes([]);
      window.scrollTo({ top: 0 });
    };
    return <CutResults questions={list} outcomes={outcomes} next={next} onAgain={again} />;
  }

  const result = checkCuts(question.cuts, marked, question.words.map((w) => w.zh));
  const toggle = (i: number) => {
    const now = new Set(marked);
    if (!now.delete(i)) now.add(i);
    setMarked(now);
  };
  const check = () => {
    const before = outcomes[index];
    const outcome = before ? { ...before, solved: before.solved || result.ok } : { first: result, clean: result.ok && !hinted, solved: result.ok };
    setOutcomes([...outcomes.slice(0, index), outcome]);
    setChecked(true);
  };
  const retry = () => {
    stopChinese();
    setChecked(false);
  };
  const goOn = () => {
    stopChinese();
    setMarked(new Set());
    setChecked(false);
    setHinted(false);
    setIndex(index + 1);
  };

  return (
    <div ref={frame} className="flex min-h-0 flex-1 -scroll-mt-2 flex-col">
      <PracticeHeader title={`HSK ${level} · Reconoce las palabras`} index={index} count={list.length} steps={list.map((_, i) => (outcomes[i] ? stepOf(outcomes[i]) : i === index ? "current" : "todo"))} />
      <PracticeBody prompt="Lee la oración y separa las palabras que reconoces" className="gap-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex min-h-11 items-center justify-between gap-2 text-sm text-muted-foreground">
            <p>{marked.size === 0 ? "Sin separaciones" : marked.size === 1 ? "1 separación" : `${marked.size} separaciones`}</p>
            {!checked && <Button variant="ghost" className="min-h-11" disabled={marked.size === 0} onClick={() => setMarked(new Set())}><RotateCcw aria-hidden />Reiniciar</Button>}
          </div>
          <div ref={board} tabIndex={-1} role="group" aria-label="Oración" className="outline-none">
            <Board question={question} marked={marked} result={checked ? result : undefined} onToggle={toggle} />
          </div>
          {!checked && <p className="text-center text-sm text-balance text-muted-foreground">Toca entre dos caracteres para separar. Toca otra vez para quitar la separación.</p>}
          {!checked && hinted && (
            <p role="status" className="flex items-start gap-2 rounded-lg bg-gold/10 px-3 py-2 text-[15px]"><Lightbulb className="mt-1 size-4 shrink-0 text-gold" aria-hidden />{question.hint}</p>
          )}
        </div>
        {checked && <Review ref={review} question={question} result={result} />}
      </PracticeBody>
      <PracticeActionBar className="max-w-2xl">
        {checked ? (
          <>
            {!result.ok && <Button size="lg" variant="outline" className="flex-1" onClick={retry}>Volver a intentar</Button>}
            <Button size="lg" className="flex-1" onClick={goOn}>{index + 1 === list.length ? "Ver resultados" : "Continuar"}</Button>
          </>
        ) : (
          <>
            <Button size="lg" variant="outline" disabled={hinted} onClick={() => setHinted(true)}><Lightbulb aria-hidden />Pista</Button>
            <Button size="lg" className="flex-1" disabled={marked.size === 0} onClick={check}>Comprobar</Button>
          </>
        )}
      </PracticeActionBar>
    </div>
  );
}

const Zh = ({ children }: { children: string }) => <span lang="zh-Hans" className="font-hanzi text-[1.15em] whitespace-nowrap">{children}</span>;

type GapState = "open" | "ok" | "missed" | "extra";

/** La oración: un bloque por cada trozo separado. Lo que es una palabra no se parte entre renglones. */
function Board({ question, marked, result, onToggle }: { question: CutQuestion; marked: ReadonlySet<number>; result?: CutResult; onToggle: (i: number) => void }) {
  const { chars, gaps } = parseCuts(question.cuts);
  // De cada corte obligatorio o signo al siguiente: el renglón solo puede cambiar ahí.
  const rows: number[][] = [[]];
  chars.forEach((_, i) => {
    rows[rows.length - 1].push(i);
    if (gaps[i] === "must" || (gaps[i] === "sign" && gaps[i - 1] === "sign")) rows.push([]);
  });
  const isSign = (i: number) => gaps[i] === "sign" && gaps[i - 1] === "sign";
  return (
    <p lang="zh-Hans" className="flex flex-wrap justify-center gap-y-1 font-hanzi text-[28px] text-hanzi-ink sm:text-[32px]">
      {rows.map((row) => (
        <span key={row[0]} className="flex">
          {row.map((i) => {
            if (isSign(i)) return <span key={i} className="flex h-13 w-6 items-center">{chars[i]}</span>;
            const startsBlock = i === 0 || gaps[i - 1] === "sign" || marked.has(i - 1);
            const endsBlock = i === chars.length - 1 || gaps[i] === "sign" || marked.has(i);
            const state: GapState = !result ? "open" : result.missed.includes(i) ? "missed" : result.extra.includes(i) ? "extra" : "ok";
            return (
              <span key={i} data-cell className="relative flex h-16 w-9 justify-center sm:w-10">
                <span
                  aria-hidden
                  className={cn("absolute inset-x-0 top-0 h-13 border-y border-gold/45 bg-gold/15", startsBlock && "left-[2px] rounded-l-lg border-l", endsBlock && "right-[2px] rounded-r-lg border-r")}
                />
                <span className="relative flex h-13 items-center">{chars[i]}</span>
                {i < gaps.length && gaps[i] !== "sign" && <Gap before={chars[i]} after={chars[i + 1]} cut={marked.has(i)} state={state} onToggle={() => onToggle(i)} />}
              </span>
            );
          })}
          {row.at(-1) === chars.length - 1 && <span className="flex h-13 w-6 items-center">{question.end}</span>}
        </span>
      ))}
    </p>
  );
}

/** El hueco entre dos caracteres: se toca de la mitad de uno a la mitad del otro. */
function Gap({ before, after, cut, state, onToggle }: { before: string; after: string; cut: boolean; state: GapState; onToggle: () => void }) {
  const said = state === "missed" ? ", faltó separar" : state === "extra" ? ", sobra" : "";
  return (
    <button
      type="button"
      data-gap
      data-state={state}
      aria-pressed={cut}
      aria-label={`Separación entre ${before} y ${after}${said}`}
      disabled={state !== "open"}
      onClick={onToggle}
      className="group absolute top-0 left-1/2 z-1 flex h-16 w-full cursor-pointer justify-center rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default"
    >
      {state === "missed" ? (
        <span className="h-13 border-l-3 border-dashed border-rating-2" aria-hidden />
      ) : cut ? (
        <span className="relative flex h-13 justify-center" aria-hidden>
          <span className={cn("h-full w-[2px] rounded-full", state === "open" ? "bg-gold" : state === "extra" ? "bg-rating-1" : "bg-rating-3")} />
          {state === "extra" && <X className="absolute -bottom-4 size-4 text-rating-1" strokeWidth={3} />}
        </span>
      ) : (
        state === "open" && (
          <>
            <span className="absolute top-0 h-13 w-[2px] rounded-full bg-gold opacity-0 group-hover:opacity-50" aria-hidden />
            <span className="absolute bottom-1 size-1.5 rounded-full bg-muted-foreground/70 group-hover:bg-gold" aria-hidden />
          </>
        )
      )}
    </button>
  );
}

const TITLE = { right: "¡Muy bien!", partial: "Casi: un solo fallo", wrong: "Todavía no" } as const;

/** La corrección, justo debajo de la oración: qué falló con sus palabras, cada palabra explicada y la traducción. */
function Review({ ref, question, result }: { ref: React.Ref<HTMLDivElement>; question: CutQuestion; result: CutResult }) {
  const tone = ANSWER_TONE[result.grade];
  const Icon = { right: Check, partial: Info, wrong: X }[result.grade];
  return (
    <div ref={ref} tabIndex={-1} role="group" aria-label="Corrección" className="overflow-hidden rounded-2xl border border-border bg-card outline-none">
      <div role="status" className={cn("flex items-start gap-3 px-4 py-3", tone.surface)}>
        <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone.solid)} aria-hidden><Icon className="size-5" /></span>
        <div className="flex min-w-0 flex-col gap-1 text-[15px]">
          <p className="text-lg leading-8 font-semibold">{TITLE[result.grade]}</p>
          {result.split.map((w) => <p key={w}><Zh>{w}</Zh> es una sola palabra.</p>)}
          {result.glued.map(([a, b], i) => <p key={i}>Falta separar <Zh>{a}</Zh> de <Zh>{b}</Zh>.</p>)}
          {result.accepted.length > 0 && <p>También vale como lo pusiste: {result.accepted.map((w, i) => <span key={i}>{i > 0 && ", "}<Zh>{w}</Zh></span>)}.</p>}
        </div>
      </div>
      <div className="flex flex-col gap-3 px-4 py-4">
        <p className="text-sm text-muted-foreground">Una forma válida de leer la oración</p>
        <ul aria-label="Las palabras" className="flex flex-wrap gap-2">
          {question.words.map((w, i) => (
            <li key={i} data-wrong={result.wrongWords.includes(i) || undefined} className={cn("flex max-w-36 min-w-14 flex-col items-center rounded-lg border px-2 py-1.5 text-center", result.wrongWords.includes(i) ? "border-rating-2 bg-rating-2/15" : "border-border")}>
              <span lang="zh-Hans" className="font-hanzi text-2xl text-hanzi-ink">{w.zh}</span>
              <span lang="zh-Latn" className="text-sm">{w.pinyin}</span>
              <span className="text-xs text-balance text-muted-foreground">{w.es}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 border-t border-border pt-3">
          <Button variant="outline" size="icon-lg" className="shrink-0 rounded-full" aria-label="Escuchar la oración" onClick={() => speakChinese(plainText(question.cuts) + question.end)}><Volume2 aria-hidden /></Button>
          <p>{question.es}</p>
        </div>
      </div>
    </div>
  );
}

function CutResults({ questions, outcomes, next, onAgain }: { questions: readonly CutQuestion[]; outcomes: readonly Outcome[]; next?: { href: string; label: string }; onAgain: () => void }) {
  const split = [...new Set(outcomes.flatMap((o) => o.first.split))];
  const clean = outcomes.filter((o) => o.clean).length;
  const later = outcomes.filter((o) => o.solved && !o.clean).length;
  return (
    <ResultsLayout
      summary={`${clean} de ${questions.length} al primer intento y sin pista`}
      detail={later > 0 ? `Resolviste ${later} más con pista o con otro intento.` : undefined}
      bar={
        <>
          <Button size="lg" onClick={onAgain}>Otras ocho oraciones</Button>
          {next && <Link href={next.href} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{next.label}</Link>}
        </>
      }
    >
      {split.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="border-b border-border pb-2 font-medium">Palabras que partiste</h2>
          <ul lang="zh-Hans" className="flex flex-wrap gap-2 font-hanzi text-2xl">{split.map((w) => <li key={w} className="rounded-lg bg-muted px-3 py-1">{w}</li>)}</ul>
        </section>
      )}
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">Las oraciones</h2>
        <ul>
          {questions.map((q, i) => {
            const { clean: atOnce, solved } = outcomes[i];
            const Icon = atOnce ? Check : solved ? RotateCcw : X;
            return (
              <li key={q.id} className="flex items-start gap-3 border-b border-border py-3">
                <Icon className={cn("mt-1 size-5 shrink-0", ANSWER_TONE[atOnce ? "right" : solved ? "partial" : "wrong"].text)} aria-hidden />
                <div className="min-w-0">
                  <span className="sr-only">{atOnce ? "A la primera: " : solved ? "Con pista o con otro intento: " : "Sin resolver: "}</span>
                  <p lang="zh-Hans" className="flex flex-wrap gap-x-3 font-hanzi text-xl text-hanzi-ink">{q.words.map((w, k) => <span key={k}>{w.zh}</span>)}</p>
                  <p className="text-sm text-muted-foreground">{q.es}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="text-xs text-muted-foreground">Borrador: falta que revise las separaciones, los significados y las pistas una persona que sepa bien chino.</p>
    </ResultsLayout>
  );
}
