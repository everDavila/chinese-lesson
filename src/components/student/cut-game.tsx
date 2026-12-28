"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { checkCuts, parseCuts, plainText, shownCuts, type CutQuestion } from "@/lib/cuts";
import { speakChinese, stopChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ResultsLayout } from "./practice/practice-results";
import { nextLabel, PracticeActionBar, PracticeBody, PracticeHeader } from "./practice/practice-shell";

// «Corta la frase» (BRIEF-CORTA-LA-FRASE.md): una oración seguida, sin pinyin ni traducción, y se toca entre los
// caracteres donde termina cada palabra. Al comprobar se ve qué corte faltó y cuál sobró; los discutibles valen siempre.

const ROUND = 8;

export function CutGame({ level, questions, next }: { level: number; /** Ya barajadas; se juegan de ocho en ocho. */ questions: readonly CutQuestion[]; next?: { href: string; label: string } }) {
  const [round, setRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const [checked, setChecked] = useState(false);
  /** Los cortes puestos en cada oración ya corregida de la tanda. */
  const [done, setDone] = useState<readonly ReadonlySet<number>[]>([]);
  const frame = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const list = questions.slice(round * ROUND, (round + 1) * ROUND);
  const question = list[index];

  useEffect(() => stopChinese, []);
  // «Siguiente» desaparece al pulsarlo: el foco va a la oración nueva.
  useEffect(() => {
    if (index > 0) board.current?.focus({ preventScroll: true });
  }, [index]);
  // Desde la primera corrección, la página baja hasta el ejercicio: así caben la oración, su traducción y el panel.
  useEffect(() => {
    if (index > 0 || checked) frame.current?.scrollIntoView({ block: "start" });
  }, [index, checked]);

  if (!question) {
    const again = () => {
      setRound((round + 1) * ROUND < questions.length ? round + 1 : 0);
      setIndex(0);
      setDone([]);
      window.scrollTo({ top: 0 });
    };
    return <CutResults questions={list} done={done} next={next} onAgain={again} />;
  }

  const { chars, gaps } = parseCuts(question.cuts);
  const result = checkCuts(question.cuts, marked);
  const toggle = (i: number) => {
    const now = new Set(marked);
    if (!now.delete(i)) now.add(i);
    setMarked(now);
  };
  const goOn = () => {
    stopChinese();
    setDone([...done, marked]);
    setMarked(new Set());
    setChecked(false);
    setIndex(index + 1);
  };

  return (
    <div ref={frame} className="flex min-h-0 flex-1 flex-col">
      <PracticeHeader title={`HSK ${level} · Corta la frase`} index={index} count={list.length} />
      <PracticeBody prompt="Toca donde termina cada palabra">
        <div ref={board} tabIndex={-1} role="group" aria-label="Oración" className="rounded-xl border border-border bg-card px-4 py-5 outline-none">
          <p lang="zh-Hans" className="flex flex-wrap gap-y-2 font-hanzi text-3xl text-hanzi-ink">
            {chars.map((c, i) => {
              if (gaps[i - 1] === "sign" && /[，。？！]/.test(c)) return null;
              const sign = gaps[i] === "sign" ? chars[i + 1] : i === chars.length - 1 ? question.end : "";
              return (
                <span key={i} className="relative flex h-14 items-center">
                  <span className="w-10 text-center">{c}</span>
                  {sign && <span className="w-6">{sign}</span>}
                  {i < gaps.length && gaps[i] !== "sign" && <Gap before={c} after={chars[i + 1]} cut={marked.has(i)} state={checked ? (result.missed.includes(i) ? "missed" : result.extra.includes(i) ? "extra" : "ok") : "open"} onToggle={() => toggle(i)} />}
                </span>
              );
            })}
          </p>
        </div>
        {checked ? (
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon-lg" className="shrink-0 rounded-full" aria-label="Escuchar la oración" onClick={() => speakChinese(plainText(question.cuts) + question.end)}><Volume2 aria-hidden /></Button>
            <div className="min-w-0">
              <p lang="zh-Latn" className="text-sm text-muted-foreground">{question.pinyin}</p>
              <p>{question.es}</p>
            </div>
          </div>
        ) : (
          <p className="text-center text-sm text-muted-foreground">Toca entre dos caracteres para cortar. Toca otra vez para quitar el corte.</p>
        )}
      </PracticeBody>
      {checked ? (
        <FeedbackPanel result={result.ok ? "right" : "wrong"} title={result.ok ? "¡Bien cortada!" : "Casi: mira los cortes"} actionLabel={nextLabel(index + 1 === list.length)} onAction={goOn}>
          {!result.ok && (
            <ul className="flex flex-col gap-1 text-[15px]">
              {result.split.map((w) => <li key={w}><Zh>{w}</Zh> es una sola palabra.</li>)}
              {result.glued.map(([a, b], i) => <li key={i}>Faltó cortar entre <Zh>{a}</Zh> y <Zh>{b}</Zh>.</li>)}
            </ul>
          )}
        </FeedbackPanel>
      ) : (
        <PracticeActionBar>
          <Button size="lg" className="flex-1" disabled={marked.size === 0} onClick={() => setChecked(true)}>Comprobar</Button>
        </PracticeActionBar>
      )}
    </div>
  );
}

const Zh = ({ children }: { children: string }) => <span lang="zh-Hans" className="font-hanzi text-[1.15em]">{children}</span>;

/** El hueco entre dos caracteres: se toca de la mitad de uno a la mitad del otro. */
function Gap({ before, after, cut, state, onToggle }: { before: string; after: string; cut: boolean; state: "open" | "ok" | "missed" | "extra"; onToggle: () => void }) {
  const said = state === "missed" ? ", faltó cortar" : state === "extra" ? ", sobra" : "";
  return (
    <button
      type="button"
      data-gap
      data-state={state}
      aria-pressed={cut}
      aria-label={`Cortar entre ${before} y ${after}${said}`}
      disabled={state !== "open"}
      onClick={onToggle}
      className="group absolute top-0 left-5 z-1 flex h-14 w-10 cursor-pointer items-center justify-center rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default"
    >
      {state === "missed" ? (
        <span className="h-11 border-l-3 border-dashed border-gold" aria-hidden />
      ) : cut ? (
        <span className="relative flex h-11 items-center justify-center" aria-hidden>
          <span className={cn("h-full w-1 rounded-full", state === "open" ? "bg-primary" : state === "extra" ? "bg-destructive" : "bg-rating-3")} />
          {state === "extra" && <X className="absolute -top-2.5 size-4 text-destructive" strokeWidth={3} />}
        </span>
      ) : (
        state === "open" && <span className="size-1 translate-y-5 rounded-full bg-muted-foreground/50 group-hover:bg-primary" aria-hidden />
      )}
    </button>
  );
}

function CutResults({ questions, done, next, onAgain }: { questions: readonly CutQuestion[]; done: readonly ReadonlySet<number>[]; next?: { href: string; label: string }; onAgain: () => void }) {
  const results = questions.map((q, i) => checkCuts(q.cuts, done[i]));
  const split = [...new Set(results.flatMap((r) => r.split))];
  return (
    <ResultsLayout
      summary={`${results.filter((r) => r.ok).length} de ${questions.length} oraciones bien cortadas`}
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
            const Icon = results[i].ok ? Check : X;
            return (
              <li key={q.id} className="flex items-start gap-3 border-b border-border py-3">
                <Icon className={cn("mt-1 size-5 shrink-0", ANSWER_TONE[results[i].ok ? "right" : "wrong"].text)} aria-hidden />
                <div className="min-w-0">
                  <span className="sr-only">{results[i].ok ? "Bien cortada: " : "Con fallos: "}</span>
                  <p lang="zh-Hans" className="flex flex-wrap gap-x-3 font-hanzi text-xl text-hanzi-ink">{shownCuts(q.cuts + q.end).map((g, k) => <span key={k}>{g}</span>)}</p>
                  <p className="text-sm text-muted-foreground">{q.es}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <p className="text-xs text-muted-foreground">Borrador: falta que revise los cortes una persona que sepa bien chino.</p>
    </ResultsLayout>
  );
}
