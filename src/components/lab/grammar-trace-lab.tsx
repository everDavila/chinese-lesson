"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lightbulb, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackPanel } from "@/components/student/feedback-panel";
import { ANSWER_TONE } from "@/components/student/practice/answer-tone";
import { PracticeActionBar } from "@/components/student/practice/practice-shell";
import { StrokeCells, type CellsProgress, type StrokeCellsHandle } from "@/components/student/stroke-cells";
import { buildTraceSession, HINT_AFTER, traceOutcome, type TraceItem, type TraceOutcome } from "@/lib/grammar-trace";
import { cn } from "@/lib/utils";

// Piloto «Traza la pieza» (/lab/gramatica-trazo). Frase de HSK 1 con un hueco:
// el alumno escribe a mano, de memoria (sin contorno), la pieza del punto de
// gramática. Hanzi Writer valida cada trazo; desde el 2.º fallo sale la pista
// de gramática y desde el 3.º se marca el trazo; «No me sale» la muestra.
// 10 son 10: lo fallado no vuelve a la tanda, se ofrece al final. No guarda nada.
// Sin audio todavía: estas frases no tienen grabación (BRIEF-GRAMATICA-NIVELES.md).

const SIZE = 10;

type Result = { item: TraceItem; outcome: TraceOutcome; mistakes: number };

export function GrammarTraceLab() {
  const [session, setSession] = useState<TraceItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState<CellsProgress | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [round, setRound] = useState(0);
  const cells = useRef<StrokeCellsHandle>(null);
  const done = progress !== null && progress.completed === progress.total;
  // Cada frase, al resolverse y el final empiezan arriba: la frase completa (o el resultado) a la vista.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, done, session]);

  const start = (items?: TraceItem[]) => {
    setSession(items ?? buildTraceSession(SIZE, Math.random));
    setIndex(0);
    setProgress(null);
    setResults([]);
    setRound((r) => r + 1);
  };

  if (!session) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-gold uppercase">Gramática · HSK 1 · piloto</p>
        <h1 className="font-display text-3xl font-semibold">Traza la pieza</h1>
        <p className="text-muted-foreground">
          Ves una frase con un hueco. Escribe a mano, de memoria, la pieza que falta: 没, 了, 吗, 很… No hay contorno: tienes
          que saber cuál va. Si fallas dos trazos, sale una pista de gramática.
        </p>
        <p className="text-sm text-muted-foreground">10 frases de las 24 del piloto de HSK 1. No se guarda nada.</p>
        <Button size="lg" onClick={() => start()}>Empezar</Button>
      </main>
    );
  }

  if (index >= session.length) return <Finished results={results} onAgain={() => start()} onRetry={(items) => start(items)} />;

  const item = session[index];
  const mistakes = progress?.mistakes ?? 0;
  const revealed = progress?.revealed ?? false;
  const outcome = traceOutcome(mistakes, revealed);
  const isLast = index === session.length - 1;

  const next = () => {
    setResults((r) => [...r, { item, outcome, mistakes }]);
    setProgress(null);
    setIndex((i) => i + 1);
  };

  return (
    <div className="flex min-h-[calc(100svh-6rem)] flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 pt-4 pb-6 sm:px-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex justify-between text-xs font-semibold tracking-[0.14em] text-gold uppercase">
            <span>Práctica · Contexto</span>
            <span className="tabular-nums">{String(index + 1).padStart(2, "0")} / {session.length}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={session.length} aria-valuenow={index + 1}>
            <div className="h-full bg-(--dim-ctx) transition-[width]" style={{ width: `${((index + 1) / session.length) * 100}%` }} />
          </div>
        </div>
        <div>
          <p className="text-xs font-bold tracking-[0.12em] text-(--dim-ctx) uppercase">Gramática · HSK 1 · Traza la pieza</p>
          <h1 className="font-display text-[1.75rem] leading-tight font-semibold">Escribe la pieza que falta</h1>
        </div>

        <section aria-label="Frase" className="rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">
          <p lang="zh-Hans" className="font-hanzi text-[1.75rem] leading-snug text-hanzi-ink">
            {item.zh.before}
            <span
              className={cn(
                "mx-0.5 inline-block min-w-[1.6em] border-b-2 text-center",
                done ? (outcome === "shown" ? "border-rating-1 text-rating-1" : "border-(--dim-ctx) text-(--dim-ctx)") : "border-primary",
              )}
            >
              {done ? item.zh.gap : <span className="sr-only">hueco</span>}
              {!done && <span aria-hidden>　</span>}
            </span>
            {item.zh.after}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {item.pinyin.before}
            <span className={cn("inline-block min-w-[2.5em] text-center", !done && "border-b border-muted-foreground/50")}>{done ? item.pinyin.gap : " "}</span>
            {item.pinyin.after}
          </p>
          <p className="mt-1 text-[15px]">{item.es}</p>
          {/* El título del punto nombra la pieza (想, 了, 吗…): solo se muestra al resolver. */}
          {done && <span className="mt-3 inline-flex rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-accent-foreground">{item.point.title}</span>}
        </section>

        {!done && mistakes >= HINT_AFTER && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-rating-2 bg-rating-2/15 px-3 py-2 text-sm">
            <Lightbulb className="size-4 shrink-0" aria-hidden /> Pista: {item.hint}
          </p>
        )}

        <p className="text-[15px] text-muted-foreground">
          {item.chars.length > 1 ? `Escribe los ${item.chars.length} caracteres, trazo a trazo.` : "Escribe el carácter con el dedo, trazo a trazo."}
        </p>
        {/* Encima van unos 28rem (franja, frase, pista) y la barra de abajo ocupa unos 4: la casilla cabe sin quedar debajo (mín. 14rem). */}
        <StrokeCells
          key={`${round}-${index}`}
          ref={cells}
          chars={item.chars}
          guide={false}
          maxSide="min(30rem, max(14rem, calc(100dvh - 34rem)))"
          onProgress={setProgress}
        />
      </main>
      {!done && (
        <PracticeActionBar className="justify-center">
          <Button variant="outline" size="lg" onClick={() => cells.current?.reveal()}>
            No me sale
          </Button>
        </PracticeActionBar>
      )}
      {done && (
        <FeedbackPanel
          result={outcome === "shown" ? "wrong" : "right"}
          title={outcome === "clean" ? "¡Bien!" : outcome === "helped" ? `Bien, con ${mistakes} ${mistakes === 1 ? "fallo" : "fallos"}` : `Era ${item.zh.gap}`}
          actionLabel={isLast ? "Terminar" : "Siguiente"}
          onAction={next}
        >
          <p className="text-[15px] leading-relaxed"><b>Por qué:</b> {item.why}</p>
        </FeedbackPanel>
      )}
    </div>
  );
}

function Finished({ results, onAgain, onRetry }: { results: Result[]; onAgain: () => void; onRetry: (items: TraceItem[]) => void }) {
  const clean = results.filter((r) => r.outcome === "clean").length;
  const toReview = results.filter((r) => r.outcome !== "clean");
  const ordered = [...toReview, ...results.filter((r) => r.outcome === "clean")];
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-semibold">¡Práctica completada!</h1>
      <p className="text-lg">
        <b>{clean}</b> de {results.length} sin fallos
      </p>
      <ul className="flex flex-col gap-2">
        {ordered.map(({ item, outcome, mistakes }) => (
          <li key={item.id} className={cn("flex items-start gap-3 rounded-xl border p-3", outcome === "clean" ? "border-border bg-card" : outcome === "shown" ? ANSWER_TONE.wrong.surface : ANSWER_TONE.partial.surface)}>
            <span className={cn("mt-1 flex size-6 shrink-0 items-center justify-center rounded-full", outcome === "shown" ? ANSWER_TONE.wrong.solid : outcome === "helped" ? ANSWER_TONE.partial.solid : ANSWER_TONE.right.solid)} aria-hidden>
              {outcome === "shown" ? <X className="size-4" /> : <Check className="size-4" />}
            </span>
            <div className="min-w-0">
              <p lang="zh-Hans" className="font-hanzi text-xl">
                {item.zh.before}
                <b className="text-(--dim-ctx)">{item.zh.gap}</b>
                {item.zh.after}
              </p>
              <p className="text-sm text-muted-foreground">
                {item.es} · {outcome === "clean" ? "sin fallos" : outcome === "shown" ? "se mostró" : `${mistakes} ${mistakes === 1 ? "fallo" : "fallos"}`}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        {toReview.length > 0 && (
          <Button size="lg" onClick={() => onRetry(toReview.map((r) => r.item))}>
            <RotateCcw aria-hidden /> Repasar {toReview.length} {toReview.length === 1 ? "frase" : "frases"}
          </Button>
        )}
        <Button size="lg" variant={toReview.length > 0 ? "outline" : "default"} onClick={onAgain}>
          Otras 10 frases
        </Button>
      </div>
    </main>
  );
}
