"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { enqueueEvent, enqueueStudied } from "@/lib/outbox";
import { alignMatch, buildRounds, layoutRound, seedFrom, seededRng, tap, type PairCard, type Pick } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { FeedbackPanel } from "./feedback-panel";
import { muteStore } from "./ficha-estudio";
import { ToneText } from "./tone-text";
import { clock, usePracticeClock } from "./use-practice-clock";
import { ANSWER_TONE } from "./practice/answer-tone";
import { PracticeEmpty, PracticeFinished, PracticeFrame, PracticeHeader, PracticeActionBar } from "./practice/practice-shell";
import { PinyinToggle } from "./practice/word-result";

// Ejercicio «Emparejar»: rondas de cinco palabras; une cada hanzi con su
// significado (toca uno y luego el otro, en cualquier orden). Es reconocimiento
// con apoyo visual, más fácil que la tarjeta, así que NO sube el intervalo de
// repaso: acertar a la primera marca la palabra como vista, la deja para mañana
// y suma tiempo a la sesión; fallar la deja frágil, como en la tarjeta. Va por
// rondas, no por preguntas, así que lleva su propio recorrido; la cabecera, el
// final y los colores vienen de practice/.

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
  // Orden de la columna derecha por ronda, una vez que los aciertos movieron fichas (ver alignMatch).
  const [rightOrders, setRightOrders] = useState<Readonly<Record<number, string[]>>>({});
  const rightEls = useRef(new Map<string, HTMLElement>());
  // Dónde estaba cada significado antes de reordenar: el efecto lo desliza desde ahí (FLIP).
  const slideFrom = useRef<Map<string, DOMRect> | null>(null);
  const roundHeader = useRef<HTMLElement>(null);
  const startedAt = useRef(clock());
  const sessionId = useRef<string | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { touch, activeMs } = usePracticeClock(() => {});

  useEffect(() => () => clearTimeout(wrongTimer.current), []);

  useLayoutEffect(() => {
    const before = slideFrom.current;
    slideFrom.current = null;
    if (!before || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const [id, el] of rightEls.current) {
      const was = before.get(id);
      if (!was) continue;
      const now = el.getBoundingClientRect();
      const dy = was.top - now.top;
      if (!dy) continue;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: 260, easing: "cubic-bezier(0.2, 0, 0, 1)" });
    }
  }, [rightOrders]);

  useEffect(() => {
    if (roundIndex === 0) return;
    roundHeader.current?.scrollIntoView({ block: "start" });
    roundHeader.current?.focus({ preventScroll: true });
  }, [roundIndex]);

  if (rounds.length === 0) return <PracticeEmpty reason="Emparejar necesita al menos dos palabras con significados distintos. Elige otra fuente." />;

  const round = allRounds[roundIndex];
  const { left } = layouts[roundIndex];
  const right = (rightOrders[roundIndex] ?? layouts[roundIndex].right.map((c) => c.id)).map((id) => round.find((c) => c.id === id)!);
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
      enqueueStudied({ sessionId: sessionId.current, senseId: card.id, activeMs: activeMs(), recognized: true });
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
      const id = result.matched;
      const order = alignMatch(left, right.map((c) => c.id), id);
      if (order.some((rid, i) => rid !== right[i].id)) {
        slideFrom.current = new Map([...rightEls.current].map(([rid, el]) => [rid, el.getBoundingClientRect()]));
        setRightOrders({ ...rightOrders, [roundIndex]: order });
      }
      setMatched(new Set([...matched, id]));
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
    if (wrongPair.some((tile) => tile.id === card.id && tile.side === side)) return ANSWER_TONE.wrong.surface;
    if (pick && pick.side === side && pick.id === card.id) return "border-foreground bg-muted";
    return "border-border bg-card hover:bg-muted";
  };

  if (finished) {
    const slips = cards.filter((c) => mistakes[c.id]);
    return (
      <PracticeFinished xiaomo words={rounds.flat().map((c) => c.id)} summary={`${firstTry} de ${total} a la primera.${slips.length > 0 ? " Las que fallaste vuelven pronto a tu repaso." : " Ninguna falló."}`}>
        {slips.length > 0 && <p lang="zh-Hans" className="font-hanzi text-3xl tracking-wider">{slips.slice(0, 8).map((c) => c.hanzi).join(" ")}</p>}
      </PracticeFinished>
    );
  }

  // Una ficha. Acertada, se suelda con su pareja de la misma fila: pierde el borde y las
  // esquinas del lado de adentro, y la de la izquierda tiende un puente sobre el hueco.
  const tileButton = (side: "left" | "right", card: PairCard) => {
    const welded = matched.has(card.id);
    return (
      <button
        type="button"
        onClick={() => press(side, card)}
        disabled={welded}
        aria-pressed={!!pick && pick.side === side && pick.id === card.id}
        lang={side === "left" ? "zh-Hans" : "es"}
        className={cn(
          tile,
          state(side, card),
          side === "left" ? "font-hanzi text-2xl" : "text-base",
          welded && side === "left" && "relative rounded-r-none border-r-0 after:absolute after:-top-0.5 after:-bottom-0.5 after:left-full after:w-3 after:border-y-2 after:border-rating-3/40 after:bg-rating-3/10",
          welded && side === "right" && "rounded-l-none border-l-0",
        )}
      >
        {welded && side === "left" && <Check className="mr-2 size-4 shrink-0" aria-hidden />}
        {side === "left" ? (
          <span className="flex flex-col items-center leading-tight">
            {showPinyin && card.pinyin && <ToneText pinyin={card.pinyin} colored className="text-sm" />}
            {card.hanzi}
          </span>
        ) : (
          card.meaning
        )}
      </button>
    );
  };

  return (
    <PracticeFrame>
      <PracticeHeader
        title={lesson.title}
        index={roundIndex}
        count={allRounds.length}
        progress={{ value: cards.filter((c) => matched.has(c.id)).length, max: total, label: "Palabras emparejadas" }}
        headerRef={roundHeader}
        label={`Ronda ${roundIndex + 1} de ${allRounds.length}`}
      >
        <PinyinToggle on={showPinyin} onChange={setShowPinyin} />
      </PracticeHeader>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="sr-only">Empareja cada palabra con su significado</h1>
        {!done && <p className={cn("text-sm", hint ? "font-medium text-foreground" : "text-muted-foreground")} aria-live="polite">
          {hint ? `Pista: ${hint.hanzi} — ${hint.meaning}` : wrongPair.length > 0 ? "No coinciden. Intenta con otra ficha." : isRetry ? "Repaso de las que fallaste: toca una palabra y luego su significado." : "Toca una palabra y luego su significado."}
        </p>}
        {!done ? (
          // Fila a fila (no dos columnas sueltas): así cada hanzi y el significado de su fila
          // miden lo mismo de alto, y el par acertado se suelda sin escalones.
          <div className="grid grid-cols-2 gap-3">
            {left.map((card, i) => (
              <div key={card.id} className="contents">
                {tileButton("left", card)}
                <div ref={(el) => { if (el) rightEls.current.set(right[i].id, el); else rightEls.current.delete(right[i].id); }} className="flex">
                  {tileButton("right", right[i])}
                </div>
              </div>
            ))}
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
          result={isRetry || roundMistakes === 0 ? "right" : "neutral"}
          title={isRetry ? "Repaso de fallos completo" : roundMistakes === 0 ? "¡Ronda sin fallos!" : `Ronda completa · ${round.length - roundSlips} de ${round.length} a la primera`}
          actionLabel={lastRound && (isRetry || !cards.some((c) => mistakes[c.id])) ? "Terminar" : lastRound ? "Repasar los fallos" : "Siguiente ronda"}
          onAction={next}
        />
      ) : (
        <PracticeActionBar>
          <Button variant="outline" size="lg" disabled={!pick} onClick={() => {
            setWrongPair([]);
            setHintVisible(true);
          }}>Pista</Button>
          <Button size="lg" className="flex-1" disabled>Siguiente ronda</Button>
        </PracticeActionBar>
      )}
    </PracticeFrame>
  );
}
