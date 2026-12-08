"use client";

import { useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { markStudied, recordPracticeEvent } from "@/actions/student";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, judgePinyin, type PinyinCard, type PinyinVerdict } from "@/lib/pinyin-answer";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";
import { HanziCells } from "@/components/hanzi/hanzi-cells";

// Ejercicio «Pinyin»: se ve la palabra (y su significado, por si hay homógrafos) y
// se escribe su pinyin, con marcas de tono o con números («ni3hao3»). Como Elegir,
// es reconocimiento: acertar a la primera NO sube el intervalo de repaso (solo marca
// la palabra como vista y suma tiempo); fallar la deja frágil. Letras bien con el
// tono mal cuenta como fallo, pero avisa de que fue el tono. Lo fallado vuelve una
// vez al final. Texto en español mientras sea piloto.

export function PinyinGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<PinyinCard[]>(
    () =>
      buildQuestions(
        lesson.items.map((it, i) => {
          const sense = it.word.senses[it.senseIndex];
          return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
        }),
      ),
    [lesson],
  );
  const [queue, setQueue] = useState<PinyinCard[]>(initial);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [verdict, setVerdict] = useState<PinyinVerdict | null>(null);
  const [firstMisses, setFirstMisses] = useState<PinyinCard[]>([]);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const { touch, activeMs } = usePracticeClock(() => {});

  const card = queue[index] as PinyinCard | undefined;

  if (!card) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">No hay palabras con pinyin</h1>
        <p className="text-muted-foreground">Estas palabras no tienen pinyin guardado. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const count = queue.length;
  const checked = verdict !== null;
  const right = verdict === "right";
  const isRetry = queue.slice(0, index).some((q) => q.id === card.id);

  const check = () => {
    if (checked || !typed.trim()) return;
    touch();
    const result = judgePinyin(typed, card.pinyin);
    setVerdict(result);
    if (result !== "right" && !isRetry) {
      setFirstMisses([...firstMisses, card]);
      setQueue([...queue, card]);
    }
    if (signedIn && !isRetry && !card.id.startsWith("n")) {
      sessionId.current ??= crypto.randomUUID();
      if (result === "right") {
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
    setTyped("");
    setVerdict(null);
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
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="text-lg font-medium">Escribe el pinyin</h1>
        {isRetry && !checked && <p className="-mt-4 text-sm font-medium text-primary">Otra vez, la fallaste antes</p>}
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          <HanziCells hanzi={card.hanzi} />
          {card.meaning && <p className="mt-2 text-muted-foreground">{card.meaning}</p>}
        </div>
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            check();
          }}
        >
          <label htmlFor="pinyin-answer" className="sr-only">Pinyin</label>
          <input
            id="pinyin-answer"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            readOnly={checked}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            placeholder="nǐhǎo o ni3hao3"
            className={cn(
              "min-h-14 w-full rounded-xl border-2 bg-card px-4 text-center text-2xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              !checked && "border-input",
              checked && right && "border-rating-3 bg-rating-3/10",
              checked && !right && "border-destructive bg-destructive/10",
            )}
          />
          <p className="text-center text-sm text-muted-foreground">Pon el tono con la marca (ǎ) o con un número después de la sílaba (ni3). La ü se escribe v.</p>
          {!checked && <Button type="submit" size="lg" disabled={!typed.trim()}>Comprobar</Button>}
        </form>
      </main>
      {checked && (
        <FeedbackPanel
          xiaomo
          result={right ? "right" : "wrong"}
          title={right ? "¡Bien!" : verdict === "tones" ? "Casi: el tono" : "Era esta"}
          actionLabel={index === count - 1 ? "Terminar" : "Siguiente"}
          onAction={next}
        >
          <p lang="zh-Hans" className="font-hanzi text-3xl">{card.hanzi}</p>
          <ToneText pinyin={card.pinyin} colored className="text-xl" />
          <p className="text-sm text-muted-foreground">{card.meaning}</p>
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(card.hanzi)}><Volume2 aria-hidden /> Oír la palabra</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </div>
  );
}
