"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { enqueueEvent, enqueueStudied } from "@/lib/outbox";
import { buildRounds, layoutRound, seedFrom, seededRng, tap, type PairCard, type Pick } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";

// Ejercicio «Emparejar»: rondas de cinco palabras; une cada hanzi con su
// significado (toca uno y luego el otro, en cualquier orden). Es reconocimiento
// con apoyo visual, más fácil que la tarjeta, así que NO sube el intervalo de
// repaso: acertar a la primera solo marca la palabra como vista (si era nueva)
// y suma tiempo a la sesión; fallar la deja frágil, como en la tarjeta. Texto en
// español mientras sea piloto, como los otros ejercicios.

const tile =
  "flex min-h-16 w-full items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function PairingGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const cards = useMemo<PairCard[]>(
    () =>
      lesson.items.map((it, i) => ({
        id: it.senseId ?? `n${i}`,
        hanzi: it.word.hanzi,
        meaning: it.word.senses[it.senseIndex]?.meaning.es ?? "",
        pinyin: it.word.senses[it.senseIndex]?.pinyin,
      })),
    [lesson],
  );
  const rounds = useMemo(() => buildRounds(cards), [cards]);
  const seed = useMemo(() => seedFrom(cards.map((c) => c.id).join(",")), [cards]);
  // Si al final quedan palabras con fallos, se suma una ronda de repaso con solo ellas (sin contar de nuevo los fallos).
  const [retryRound, setRetryRound] = useState<PairCard[] | null>(null);
  const allRounds = useMemo(() => (retryRound ? [...rounds, retryRound] : rounds), [rounds, retryRound]);
  const layouts = useMemo(() => allRounds.map((r, i) => layoutRound(r, seededRng(seed + i))), [allRounds, seed]);
  const [showPinyin, setShowPinyin] = useState(false);

  const [roundIndex, setRoundIndex] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const [matched, setMatched] = useState<ReadonlySet<string>>(new Set());
  const [wrongPair, setWrongPair] = useState<NonNullable<Pick>[]>([]);
  const [hintVisible, setHintVisible] = useState(false);
  const [finished, setFinished] = useState(false);
  const [mistakes, setMistakes] = useState<Readonly<Record<string, number>>>({});
  const roundHeader = useRef<HTMLElement>(null);
  const startedAt = useRef(clock());
  const sessionId = useRef<string | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { touch, activeMs } = usePracticeClock(() => {});

  useEffect(() => () => clearTimeout(wrongTimer.current), []);

  useEffect(() => {
    if (roundIndex === 0) return;
    roundHeader.current?.scrollIntoView({ block: "start" });
    roundHeader.current?.focus({ preventScroll: true });
  }, [roundIndex]);

  if (rounds.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold">Faltan palabras distintas</h1>
        <p className="text-muted-foreground">Emparejar necesita al menos dos palabras con significados distintos. Elige otra fuente.</p>
        <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
      </main>
    );
  }

  const round = allRounds[roundIndex];
  const { left, right } = layouts[roundIndex];
  const isRetry = roundIndex >= rounds.length;
  const done = round.every((c) => matched.has(c.id));
  const hint = hintVisible && pick ? round.find((card) => card.id === pick.id) : undefined;
  const lastRound = roundIndex === allRounds.length - 1;
  const total = rounds.reduce((n, r) => n + r.length, 0);
  const roundSlips = round.filter((c) => mistakes[c.id]).length;
  const roundMistakes = round.reduce((n, c) => n + (mistakes[c.id] ?? 0), 0);
  const firstTry = cards.filter((c) => matched.has(c.id) && !mistakes[c.id]).length;

  // Lo que se guarda al emparejar una palabra: ver comentario del archivo.
  const save = (card: PairCard, wrong: number) => {
    if (!signedIn || card.id.startsWith("n") || isRetry) return;
    sessionId.current ??= crypto.randomUUID();
    // Primero se guarda en el teléfono y se manda cuando hay red: jugar no espera al servidor.
    if (wrong === 0) {
      enqueueStudied({ sessionId: sessionId.current, senseId: card.id, activeMs: activeMs() });
    } else {
      enqueueEvent({
        skill: "recognize",
        sessionId: sessionId.current,
        senseId: card.id,
        outcome: "wrong",
        rating: null,
        mistakes: wrong,
        strokesTotal: null,
        failedStrokes: [],
        usedHelp: false,
        msToFirstAction: null,
        msTotal: clock() - startedAt.current,
        activeMs: activeMs(),
      });
    }
  };

  const press = (side: "left" | "right", card: PairCard) => {
    if (matched.has(card.id) || done) return;
    touch();
    if (side === "left" && !muteStore.snapshot()) speakChinese(card.hanzi);
    const result = tap(pick, side, card.id);
    clearTimeout(wrongTimer.current);
    setWrongPair([]);
    setHintVisible(false);
    setPick(result.mistake ? pick : result.pick);
    if (result.matched) {
      setMatched(new Set([...matched, result.matched]));
      const found = round.find((c) => c.id === result.matched);
      if (found) save(found, mistakes[found.id] ?? 0);
    } else if (result.mistake) {
      if (!isRetry) setMistakes({ ...mistakes, [result.mistake]: (mistakes[result.mistake] ?? 0) + 1 });
      if (pick) setWrongPair([pick, { side, id: card.id }]);
      wrongTimer.current = setTimeout(() => setWrongPair([]), 700);
    }
  };

  const next = () => {
    if (lastRound && !isRetry) {
      const slips = cards.filter((c) => mistakes[c.id]);
      if (slips.length > 0) {
        // Una ronda necesita al menos dos pares: con un solo fallo se le suma otra palabra de la sesión.
        const filler = slips.length < 2 ? cards.find((c) => !mistakes[c.id] && rounds.flat().some((r) => r.id === c.id)) : undefined;
        const retry = filler ? [...slips, filler] : slips;
        setRetryRound(retry);
        setMatched(new Set([...matched].filter((id) => !retry.some((c) => c.id === id))));
        setRoundIndex(roundIndex + 1);
        setPick(null);
        return;
      }
    }
    if (lastRound) {
      setFinished(true);
      return;
    }
    setRoundIndex(roundIndex + 1);
    setPick(null);
  };

  const state = (side: "left" | "right", card: PairCard) => {
    if (matched.has(card.id)) return "border-rating-3/40 bg-rating-3/10 text-muted-foreground";
    if (hint?.id === card.id && pick?.side !== side) return "border-dashed border-gold bg-gold/15";
    if (wrongPair.some((tile) => tile.id === card.id && tile.side === side)) return "border-destructive bg-destructive/10";
    if (pick && pick.side === side && pick.id === card.id) return "border-foreground bg-muted";
    return "border-border bg-card hover:bg-muted";
  };

  if (finished) {
    const slips = cards.filter((c) => mistakes[c.id]);
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
        <XiaomoMoment event="practice.complete" size={128} />
        <h1 className="text-3xl font-semibold">¡Listo!</h1>
        <p className="text-muted-foreground">
          {firstTry} de {total} a la primera.
          {slips.length > 0 ? " Las que fallaste vuelven pronto a tu repaso." : " Ninguna falló."}
        </p>
        {slips.length > 0 && <p lang="zh-Hans" className="font-hanzi text-3xl tracking-wider">{slips.slice(0, 8).map((c) => c.hanzi).join(" ")}</p>}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants())}>Repasar con tarjetas</Link>
          <Link href="/estudiante" className={cn(buttonVariants({ variant: "outline" }))}>Elegir otra práctica</Link>
          <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  const column = (side: "left" | "right", list: PairCard[]) => (
    <ul className="flex flex-col gap-3">
      {list.map((card) => (
        <li key={card.id}>
          <button
            type="button"
            onClick={() => press(side, card)}
            disabled={matched.has(card.id)}
            aria-pressed={!!pick && pick.side === side && pick.id === card.id}
            lang={side === "left" ? "zh-Hans" : "es"}
            className={cn(tile, state(side, card), side === "left" ? "font-hanzi text-2xl" : "text-base")}
          >
            {matched.has(card.id) && <Check className="mr-2 size-4 shrink-0" aria-hidden />}
            {side === "left" ? (
              <span className="flex flex-col items-center leading-tight">
                {showPinyin && card.pinyin && <ToneText pinyin={card.pinyin} colored className="text-sm" />}
                {card.hanzi}
              </span>
            ) : (
              card.meaning
            )}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header ref={roundHeader} tabIndex={-1} aria-label={`Ronda ${roundIndex + 1} de ${allRounds.length}`} className="flex scroll-mt-16 items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Salir</Link>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{lesson.title}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Palabras emparejadas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={cards.filter((c) => matched.has(c.id)).length}>
            <div className="h-full bg-primary transition-[width]" style={{ width: `${(cards.filter((c) => matched.has(c.id)).length / total) * 100}%` }} />
          </div>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{roundIndex + 1} / {allRounds.length}</span>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="sr-only">Empareja cada palabra con su significado</h1>
        {!done && <p className={cn("text-sm", hint ? "font-medium text-foreground" : "text-muted-foreground")} aria-live="polite">
          {hint ? `Pista: ${hint.hanzi} — ${hint.meaning}` : wrongPair.length > 0 ? "No coinciden. Intenta con otra ficha." : isRetry ? "Repaso de las que fallaste: toca una palabra y luego su significado." : "Toca una palabra y luego su significado."}
        </p>}
        {!done ? (
          <div className="grid grid-cols-2 gap-3">
            {column("left", left)}
            {column("right", right)}
          </div>
        ) : (
          // El resumen de la ronda vive aquí, no dentro del panel: el panel queda corto
          // (título y botón) abajo, donde está el pulgar, y no deja un hueco arriba.
          <ul className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
            {round.map((c) => (
              <li key={c.id} className="grid grid-cols-[minmax(3rem,auto)_minmax(0,1fr)] items-baseline gap-2">
                <span lang="zh-Hans" className="font-hanzi text-2xl">{c.hanzi}</span>
                <span className="min-w-0 wrap-break-word">
                  {c.pinyin && <ToneText pinyin={c.pinyin} colored className="mr-2 font-medium" />}
                  <span className="text-muted-foreground">{c.meaning}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
      {done ? (
        <FeedbackPanel
          xiaomo
          result={isRetry || roundMistakes === 0 ? "right" : "neutral"}
          title={isRetry ? "Repaso de fallos completo" : roundMistakes === 0 ? "¡Ronda sin fallos!" : `Ronda completa · ${round.length - roundSlips} de ${round.length} a la primera`}
          actionLabel={lastRound && (isRetry || !cards.some((c) => mistakes[c.id])) ? "Terminar" : lastRound ? "Repasar los fallos" : "Siguiente ronda"}
          onAction={next}
        />
      ) : (
        <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6">
            <Button variant="outline" size="lg" disabled={!pick} onClick={() => {
              setWrongPair([]);
              setHintVisible(true);
            }}>Pista</Button>
            <Button size="lg" className="flex-1" disabled>Siguiente ronda</Button>
          </div>
        </div>
      )}
    </div>
  );
}
