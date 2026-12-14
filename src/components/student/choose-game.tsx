"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Volume2, X } from "lucide-react";
import { markStudied, recordPracticeEvent } from "@/actions/student";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { ExitButton } from "./exit-button";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado, o
// se lee el significado y se elige su hanzi (se alternan). Como Escuchar y Completar,
// es reconocimiento con apoyo (opciones): acertar a la primera NO sube el intervalo de
// repaso (solo marca la palabra como vista y suma tiempo); fallar la deja frágil. Lo
// fallado vuelve una vez al final. Texto en español mientras sea piloto.
// Feedback: la respuesta se ve en el contenido (la correcta en verde, la tuya en rojo con
// lo que de verdad es) y el audio en la tarjeta; el panel solo dice el resultado.

export function ChooseGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<ChooseQuestion[]>(() => {
    const cards: ChooseCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const [queue, setQueue] = useState<ChooseQuestion[]>(initial);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [firstMisses, setFirstMisses] = useState<ChooseCard[]>([]);
  const [showPinyin, setShowPinyin] = useState(false);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const { touch, activeMs } = usePracticeClock(() => {});

  const question = queue[index] as ChooseQuestion | undefined;

  if (!question) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Faltan palabras distintas</h1>
        <p className="text-muted-foreground">Elegir necesita varias palabras con significados distintos para ofrecer opciones. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const { card, options, direction } = question;
  const toMeaning = direction === "hanzi-meaning";
  const count = queue.length;
  const checked = chosen !== null;
  const right = chosen === card.id;
  const isRetry = queue.slice(0, index).some((q) => q.card.id === card.id);

  const pick = (option: ChooseCard) => {
    if (checked) return;
    touch();
    setChosen(option.id);
    const hit = option.id === card.id;
    if (!hit && !isRetry) {
      setFirstMisses([...firstMisses, card]);
      setQueue([...queue, question]);
    }
    if (signedIn && !isRetry && !card.id.startsWith("n")) {
      sessionId.current ??= crypto.randomUUID();
      if (hit) {
        void markStudied({ sessionId: sessionId.current, senseId: card.id, activeMs: activeMs() });
      } else {
        void recordPracticeEvent({
          skill: "recognize",
          sessionId: sessionId.current,
          senseId: card.id,
          outcome: "wrong",
          rating: null,
          mistakes: 1,
          strokesTotal: null,
          failedStrokes: [],
          usedHelp: false,
          msToFirstAction: null,
          msTotal: clock() - startedAt.current,
          activeMs: activeMs(),
        });
      }
    }
  };

  const next = () => {
    touch();
    if (index === count - 1) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setChosen(null);
  };

  if (finished) {
    const total = initial.length;
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {total - firstMisses.length} de {total} a la primera.
          {firstMisses.length > 0 ? " Estas conviene volver a verlas:" : ""}
        </p>
        {firstMisses.length > 0 && (
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            {firstMisses.map((m) => (
              <li key={m.id} className="flex flex-col items-center">
                <span lang="zh-Hans" className="font-hanzi text-3xl">{m.hanzi}</span>
                <ToneText pinyin={m.pinyin} colored className="text-sm" />
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants())}>Repasar con tarjetas</Link>
          <Link href="/estudiante" className={cn(buttonVariants({ variant: "outline" }))}>Elegir otra práctica</Link>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 py-3 sm:px-6">
        <ExitButton answered={index > 0} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="text-lg font-medium">{toMeaning ? "¿Qué significa?" : "¿Cuál es la palabra?"}</h1>
        {isRetry && !checked && <p className="-mt-4 text-sm font-medium text-primary">Otra vez, la fallaste antes</p>}
        <div className="relative rounded-xl border border-border bg-card px-4 py-6 text-center">
          {toMeaning ? (
            <>
              <HanziCells hanzi={card.hanzi} />
              {(showPinyin || checked) && <ToneText pinyin={card.pinyin} colored={checked} className="mt-2 text-lg text-muted-foreground" />}
            </>
          ) : (
            <p className="text-2xl">{card.meaning}</p>
          )}
          {checked && (
            <Button
              size="icon-lg"
              className="absolute right-2 bottom-2 rounded-full"
              aria-label={`Oír ${card.pinyin} otra vez`}
              onClick={() => speakChinese(card.hanzi)}
            >
              <Volume2 aria-hidden />
            </Button>
          )}
        </div>
        <ul className="flex flex-col gap-3">
          {options.map((o) => {
            const isAnswer = o.id === card.id;
            const on = chosen === o.id;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => pick(o)}
                  disabled={checked}
                  aria-pressed={on}
                  lang={toMeaning ? "es" : "zh-Hans"}
                  className={cn(
                    "relative flex min-h-16 w-full flex-col items-center justify-center rounded-xl border-2 px-10 py-3 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    !checked && "border-border bg-card hover:bg-muted",
                    checked && isAnswer && "border-rating-3 bg-rating-3/10",
                    checked && on && !isAnswer && "border-destructive bg-destructive/10",
                    checked && !on && !isAnswer && "border-border bg-card opacity-50",
                  )}
                >
                  {toMeaning ? (
                    <span className="text-lg">{o.meaning}</span>
                  ) : (
                    <>
                      {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                      <span lang="zh-Hans" className="font-hanzi text-3xl">{o.hanzi}</span>
                    </>
                  )}
                  {/* La que elegiste mal dice lo que de verdad es: ahí está lo que enseña el fallo. */}
                  {checked && on && !isAnswer && (
                    <span className="mt-0.5 text-sm text-muted-foreground">
                      {toMeaning ? (
                        <>es <span lang="zh-Hans">{o.hanzi}</span> <ToneText pinyin={o.pinyin} colored /></>
                      ) : (
                        <span lang="es">es «{o.meaning}»</span>
                      )}
                    </span>
                  )}
                  {checked && (isAnswer || on) && (
                    <span className={cn("absolute right-4 top-1/2 -translate-y-1/2", isAnswer ? "text-rating-3" : "text-destructive")} aria-hidden>
                      {isAnswer ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
                    </span>
                  )}
                  {checked && (isAnswer || on) && <span className="sr-only">{isAnswer ? "(la correcta)" : "(tu respuesta, incorrecta)"}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      {checked && (
        <FeedbackPanel
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : "No era esa"}
          note={right ? undefined : "Esta vuelve al final."}
          actionLabel={index === count - 1 ? "Terminar" : "Siguiente"}
          onAction={next}
        />
      )}
    </div>
  );
}
