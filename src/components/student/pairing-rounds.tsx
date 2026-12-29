"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { alignMatch, displayMeaning, layoutRound, seededRng, tap, type PairCard, type Pick } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { ExitButton } from "./exit-button";
import { muteStore } from "./ficha-estudio";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PracticeActionBar, PracticeFrame } from "./practice/practice-shell";
import { PinyinToggle } from "./practice/word-result";
import { ToneText } from "./tone-text";

// El tablero de Emparejar: una serie de rondas seguidas, sin pantallas en medio. Al
// completar una, el tablero resuelto queda a la vista un momento y entra la siguiente
// sola (un toque la adelanta). Lo usan la práctica y «Practicar errores»; qué se guarda
// y qué viene después lo decide PairingGame.

/** Cuánto queda a la vista el tablero resuelto antes de pasar solo. */
const ROUND_PAUSE_MS = 1500;
const WRONG_MS = 700;

// En pantalla ancha la ficha crece con el alto disponible: las cinco filas caben en un portátil de 768 px,
// y siempre hay sitio para el pinyin que aparece al acertar, así que las filas no se mueven.
const TALL = "sm:[@media(min-height:880px)]:text-4xl";
const tile =
  "relative flex min-h-[4.5rem] sm:min-h-[clamp(4.25rem,9vh,5.75rem)] w-full items-center justify-center rounded-xl border-2 px-5 py-2 sm:py-1 text-center transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

type Message = { kind: "right" | "wrong"; text: React.ReactNode };

export function PairingRounds({
  rounds,
  seed,
  title,
  heading,
  instruction,
  showPinyin,
  onShowPinyin,
  onMatch,
  onComplete,
}: {
  rounds: readonly PairCard[][];
  seed: number;
  /** Nombre de la práctica: se ve en pantalla ancha. */
  title: string;
  /** Título del tablero: se ve en pantalla ancha; en el celular queda para lectores de pantalla. */
  heading: string;
  instruction: string;
  showPinyin: boolean;
  onShowPinyin: (on: boolean) => void;
  /** Una palabra emparejada: con cuántos fallos y si se usó la pista. */
  onMatch?: (card: PairCard, mistakes: number, hinted: boolean) => void;
  /** Todas las rondas hechas: ids de las falladas o resueltas con pista. */
  onComplete: (weak: ReadonlySet<string>) => void;
}) {
  const layouts = useMemo(() => rounds.map((r, i) => layoutRound(r, seededRng(seed + i))), [rounds, seed]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [pick, setPick] = useState<Pick>(null);
  const [matched, setMatched] = useState<ReadonlySet<string>>(new Set());
  const [mistakes, setMistakes] = useState<Readonly<Record<string, number>>>({});
  const [hinted, setHinted] = useState<ReadonlySet<string>>(new Set());
  const [hintVisible, setHintVisible] = useState(false);
  const [wrongPair, setWrongPair] = useState<NonNullable<Pick>[]>([]);
  const [message, setMessage] = useState<Message | null>(null);
  // Orden de la columna derecha por ronda, una vez que los aciertos movieron fichas (ver alignMatch).
  const [rightOrders, setRightOrders] = useState<Readonly<Record<number, string[]>>>({});
  const rightEls = useRef(new Map<string, HTMLElement>());
  // Dónde estaba cada significado antes de reordenar: el efecto lo desliza desde ahí (FLIP).
  const slideFrom = useRef<Map<string, DOMRect> | null>(null);
  const header = useRef<HTMLElement>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const round = rounds[roundIndex];
  const { left } = layouts[roundIndex];
  const right = (rightOrders[roundIndex] ?? layouts[roundIndex].right.map((c) => c.id)).map((id) => round.find((c) => c.id === id)!);
  const done = round.every((c) => matched.has(c.id));
  const lastRound = roundIndex === rounds.length - 1;
  const total = rounds.reduce((n, r) => n + r.length, 0);
  const hint = hintVisible && pick ? round.find((c) => c.id === pick.id) : undefined;

  useEffect(() => () => clearTimeout(wrongTimer.current), []);

  useLayoutEffect(() => {
    const before = slideFrom.current;
    slideFrom.current = null;
    if (!before || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [id, el] of rightEls.current) {
      const was = before.get(id);
      if (!was) continue;
      const dy = was.top - el.getBoundingClientRect().top;
      if (!dy) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" });
    }
  }, [rightOrders]);

  useEffect(() => {
    if (roundIndex === 0) return;
    header.current?.scrollIntoView({ block: "start" });
    header.current?.focus({ preventScroll: true });
  }, [roundIndex]);

  const advance = () => {
    if (lastRound) {
      onComplete(new Set([...Object.keys(mistakes), ...hinted]));
      return;
    }
    setRoundIndex(roundIndex + 1);
    setPick(null);
    setMessage(null);
  };
  const autoAdvance = useEffectEvent(advance);
  useEffect(() => {
    if (!done) return;
    const id = setTimeout(() => autoAdvance(), ROUND_PAUSE_MS);
    return () => clearTimeout(id);
  }, [done, roundIndex]);

  const press = (side: "left" | "right", card: PairCard) => {
    if (matched.has(card.id) || done) return;
    if (side === "left" && !muteStore.snapshot()) speakChinese(card.hanzi);
    const result = tap(pick, side, card.id);
    clearTimeout(wrongTimer.current);
    setWrongPair([]);
    setHintVisible(false);
    setMessage(null);
    setPick(result.mistake ? pick : result.pick);
    if (result.matched) {
      const order = alignMatch(left, right.map((c) => c.id), card.id);
      if (order.some((id, i) => id !== right[i].id)) {
        slideFrom.current = new Map([...rightEls.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
        setRightOrders({ ...rightOrders, [roundIndex]: order });
      }
      setMatched(new Set([...matched, card.id]));
      setMessage({ kind: "right", text: <>¡Correcto! <span lang="zh-Hans" className="font-hanzi">{card.hanzi}</span>{card.pinyin && <> · <span lang="zh-Latn">{card.pinyin}</span></>}</> });
      onMatch?.(card, mistakes[card.id] ?? 0, hinted.has(card.id));
    } else if (result.mistake && pick) {
      setMistakes({ ...mistakes, [result.mistake]: (mistakes[result.mistake] ?? 0) + 1 });
      setWrongPair([pick, { side, id: card.id }]);
      setMessage({ kind: "wrong", text: "No es esa pareja. Inténtalo otra vez." });
      wrongTimer.current = setTimeout(() => setWrongPair([]), WRONG_MS);
    }
  };

  const showHint = () => {
    if (!pick) return;
    clearTimeout(wrongTimer.current);
    setWrongPair([]);
    setMessage(null);
    setHintVisible(true);
    setHinted(new Set([...hinted, pick.id]));
  };

  // Una ficha. Acertada, se suelda con su pareja de la misma fila: pierde el borde y las
  // esquinas del lado de adentro, y la de la izquierda tiende un puente sobre el hueco.
  const tileButton = (side: "left" | "right", card: PairCard) => {
    const welded = matched.has(card.id);
    const selected = !!pick && pick.side === side && pick.id === card.id;
    const wrong = wrongPair.some((t) => t.id === card.id && t.side === side);
    const color = welded
      ? "border-rating-3/40 bg-rating-3/10"
      : hint?.id === card.id && !selected
        ? "border-dashed border-gold bg-gold/15"
        : wrong
          ? ANSWER_TONE.wrong.surface
          : selected
            ? "border-foreground bg-muted"
            : "border-border bg-card hover:bg-muted";
    return (
      <button
        type="button"
        onClick={() => press(side, card)}
        disabled={welded}
        aria-pressed={selected}
        lang={side === "left" ? "zh-Hans" : "es"}
        className={cn(
          tile,
          color,
          side === "left" ? cn("font-hanzi text-2xl sm:text-3xl", TALL) : "text-base sm:text-lg",
          welded && side === "left" && "rounded-r-none border-r-0 after:absolute after:-top-0.5 after:-bottom-0.5 after:left-full after:w-3 after:border-y-2 after:border-rating-3/40 after:bg-rating-3/10",
          welded && side === "right" && "rounded-l-none border-l-0",
        )}
      >
        {wrong && <X className={cn("absolute top-1 right-1 size-3.5", ANSWER_TONE.wrong.text)} aria-hidden />}
        {welded && side === "right" && <Check className={cn("absolute top-1 right-1 size-3.5", ANSWER_TONE.right.text)} aria-hidden />}
        {side === "left" ? (
          <span className="flex flex-col items-center leading-tight">
            {(showPinyin || welded) && card.pinyin && <ToneText pinyin={card.pinyin} colored className="font-sans text-sm" />}
            {card.hanzi}
          </span>
        ) : (
          <span className="min-w-0 wrap-break-word">{displayMeaning(card.meaning)}</span>
        )}
      </button>
    );
  };

  return (
    <PracticeFrame>
      <header ref={header} tabIndex={-1} aria-label={`Ronda ${roundIndex + 1} de ${rounds.length}`} className="mx-auto flex w-full max-w-3xl scroll-mt-16 items-center gap-2 px-4 py-3 outline-none sm:gap-4 sm:px-6">
        <ExitButton answered={matched.size > 0} />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p className="flex flex-wrap justify-between gap-x-2 text-xs tabular-nums sm:text-sm">
            <span className="font-medium">Ronda {roundIndex + 1} de {rounds.length}</span>
            <span className="text-muted-foreground">{matched.size} de {total} palabras</span>
          </p>
          {/* Un tramo por ronda: se ve cuánto falta de esta y cuántas quedan. */}
          <div className="flex gap-1" role="progressbar" aria-label="Palabras emparejadas" aria-valuemin={0} aria-valuemax={total} aria-valuenow={matched.size}>
            {rounds.map((r, i) => (
              <div key={i} className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                <div className="h-full bg-primary transition-[width]" style={{ width: `${(r.filter((c) => matched.has(c.id)).length / r.length) * 100}%` }} />
              </div>
            ))}
          </div>
        </div>
        <PinyinToggle on={showPinyin} onChange={onShowPinyin} />
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4 sm:px-6">
          <div className="flex flex-col sm:pt-1">
            <p className="hidden text-xs font-semibold tracking-[0.14em] text-gold uppercase sm:block">{title}</p>
            <h1 className="sr-only sm:not-sr-only sm:font-display sm:text-3xl">{heading}</h1>
            <p className="text-sm text-muted-foreground sm:text-base">{instruction}</p>
          </div>
          <div className="-mb-1 hidden grid-cols-2 gap-3 px-1 text-xs font-medium text-muted-foreground sm:grid" aria-hidden>
            <span>Hanzi</span>
            <span>Significado</span>
          </div>
          {/* Fila a fila (no dos columnas sueltas): así cada hanzi y el significado de su fila
              miden lo mismo de alto, y el par acertado se suelda sin escalones. */}
          <div key={roundIndex} className="grid grid-cols-2 gap-3 motion-safe:animate-in motion-safe:fade-in">
            {left.map((card, i) => (
              <div key={card.id} className="contents">
                {tileButton("left", card)}
                <div ref={(el) => { if (el) rightEls.current.set(right[i].id, el); else rightEls.current.delete(right[i].id); }} className="flex">
                  {tileButton("right", right[i])}
                </div>
              </div>
            ))}
          </div>
          <p className={cn("min-h-6 text-center text-sm font-medium", message?.kind === "wrong" && ANSWER_TONE.wrong.text)} role="status" aria-live="polite">
            {hint ? <>Pista: <span lang="zh-Hans" className="font-hanzi">{hint.hanzi}</span> — {displayMeaning(hint.meaning)}</> : message?.text}
            {done && <span className="sr-only"> Ronda {roundIndex + 1} completa.</span>}
          </p>
        </main>
        <PracticeActionBar>
          <Button variant="outline" size="lg" className="flex-1 sm:mx-auto sm:max-w-60" disabled={!pick || done} onClick={showHint}>Pista</Button>
        </PracticeActionBar>
        {/* Ronda resuelta: tocar en cualquier parte no espera a que pase sola. */}
        {done && <button type="button" className="absolute inset-0 z-20 cursor-pointer" aria-label={lastRound ? "Ver el resultado" : "Siguiente ronda"} onClick={advance} />}
      </div>
    </PracticeFrame>
  );
}
