"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { markStudied, recordPracticeEvent } from "@/actions/student";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ListenCard, type ListenQuestion } from "@/lib/listening";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { prefsStore } from "./student-store";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";

// Ejercicio «Escuchar»: suena una palabra y se elige su hanzi entre tres. Se
// corrige al tocar. Como Emparejar, es reconocimiento con apoyo (opciones), más
// fácil que la tarjeta: acertar a la primera NO sube el intervalo de repaso (solo
// marca la palabra como vista y suma tiempo); fallar la deja frágil. Lo fallado
// vuelve una vez al final, sin contar de nuevo. Texto en español mientras sea
// piloto, como los otros ejercicios.

const RATES = [0.6, 0.8, 1] as const;

export function ListeningGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<ListenQuestion[]>(() => {
    const cards: ListenCard[] = lesson.items.map((it, i) => ({
      id: it.senseId ?? `n${i}`,
      hanzi: it.word.hanzi,
      pinyin: it.word.senses[it.senseIndex]?.pinyin ?? "",
      meaning: it.word.senses[it.senseIndex]?.meaning.es ?? "",
    }));
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const [queue, setQueue] = useState<ListenQuestion[]>(initial);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [firstMisses, setFirstMisses] = useState<ListenCard[]>([]);
  const [showPinyin, setShowPinyin] = useState(false);
  const [finished, setFinished] = useState(false);
  const muted = useSyncExternalStore(muteStore.subscribe, muteStore.snapshot, muteStore.serverSnapshot);
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const { touch, activeMs } = usePracticeClock(() => {});

  const question = queue[index] as ListenQuestion | undefined;

  useEffect(() => {
    if (muted || finished || !question) return;
    const timer = setTimeout(() => speakChinese(question.card.hanzi), 400);
    return () => clearTimeout(timer);
  }, [question, muted, finished]);

  if (!question) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Faltan palabras distintas</h1>
        <p className="text-muted-foreground">Escuchar necesita varias palabras que suenen diferente para ofrecer opciones. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const { card, options } = question;
  const count = queue.length;
  const checked = chosen !== null;
  const right = chosen === card.id;
  const isRetry = queue.slice(0, index).some((q) => q.card.id === card.id);

  const toggleMute = () => {
    if (!muted && typeof window !== "undefined") window.speechSynthesis?.cancel();
    muteStore.set(!muted);
  };
  const cycleRate = () => prefsStore.set({ ...prefs, audioRate: RATES[(RATES.indexOf(prefs.audioRate) + 1) % RATES.length] });

  const pick = (option: ListenCard) => {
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
        <XiaomoMoment event="practice.complete" size={128} />
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {total - firstMisses.length} de {total} a la primera.
          {firstMisses.length > 0 ? " Estas conviene volver a oírlas:" : ""}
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
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
        <Button variant="outline" aria-label={`Velocidad de la voz: ${prefs.audioRate}. Cambiar`} onClick={cycleRate} className="tabular-nums">
          {prefs.audioRate}x
        </Button>
        <Button
          variant={muted ? "outline" : "secondary"}
          aria-pressed={!muted}
          aria-label={muted ? "Activar el audio automático" : "Silenciar el audio automático"}
          onClick={toggleMute}
        >
          {muted && <VolumeX />} Auto
        </Button>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="text-lg font-medium">Elige la palabra que escuchas</h1>
        {isRetry && !checked && <p className="-mt-4 text-sm font-medium text-primary">Otra vez, la fallaste antes</p>}
        <div className="flex justify-center py-4">
          <Button variant="outline" size="lg" className="h-20 w-20 rounded-full" aria-label="Escuchar otra vez" onClick={() => speakChinese(card.hanzi)}>
            <Volume2 className="size-8" />
          </Button>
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
                  lang="zh-Hans"
                  className={cn(
                    "flex min-h-20 w-full flex-col items-center justify-center rounded-xl border-2 px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    !checked && "border-border bg-card hover:bg-muted",
                    checked && isAnswer && "border-rating-3 bg-rating-3/10",
                    checked && on && !isAnswer && "border-destructive bg-destructive/10",
                    checked && !on && !isAnswer && "border-border bg-card opacity-50",
                  )}
                >
                  {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                  <span className="font-hanzi text-3xl">{o.hanzi}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </main>
      {checked && (
        <FeedbackPanel
          xiaomo
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : "Era esta"}
          actionLabel={index === count - 1 ? "Terminar" : "Siguiente"}
          onAction={next}
        >
          <p lang="zh-Hans" className="font-hanzi text-3xl">{card.hanzi}</p>
          <ToneText pinyin={card.pinyin} colored className="text-xl" />
          <p className="text-sm text-muted-foreground">{card.meaning}</p>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </div>
  );
}
