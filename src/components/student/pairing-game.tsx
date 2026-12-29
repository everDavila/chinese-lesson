"use client";

import { useMemo, useRef, useState } from "react";
import type { Lesson } from "@/lib/lesson-types";
import { enqueueAnswer, enqueueEvent, enqueueStudied } from "@/lib/outbox";
import { buildReinforcement, buildRounds, pickSpares, seedFrom, seededRng, type PairCard } from "@/lib/pairing";
import { PairingRounds } from "./pairing-rounds";
import { pickExample } from "./practice/example-sentence";
import { itemsById, PracticeResults, REINFORCE_TITLE } from "./practice/practice-results";
import { PracticeEmpty } from "./practice/practice-shell";
import { clock, usePracticeClock } from "./use-practice-clock";

// Ejercicio «Emparejar»: une cada hanzi con su significado (toca uno y luego el otro, en
// cualquier orden). Todas las rondas van seguidas y el resultado sale una sola vez, al
// final; desde ahí se pueden reforzar solo los errores, las veces que haga falta.
//
// Es reconocimiento con apoyo visual, más fácil que la tarjeta, así que NO sube el
// intervalo de repaso: acertar a la primera marca la palabra como vista, la deja para
// mañana y suma tiempo a la sesión; con pista queda vista pero no reconocida (no se
// aplaza); fallar la deja frágil, como en la tarjeta. Reforzar no guarda nada.

/** Resultado de la práctica: las que costaron y, de esas, las que faltan recuperar. */
type Outcome = { weak: ReadonlySet<string>; pending: ReadonlySet<string> };

export function PairingGame({ lesson, signedIn = false, seed: visit = 0, spares }: {
  lesson: Lesson;
  signedIn?: boolean;
  seed?: number;
  /** Otras palabras del catálogo, para el significado que sobra si la práctica es de una sola ronda. */
  spares?: readonly PairCard[];
}) {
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
  const practiced = useMemo(() => rounds.flat(), [rounds]);
  const seed = useMemo(() => seedFrom(cards.map((c) => c.id).join(",")) + visit, [cards, visit]);

  // La oración de cada palabra, para mostrarla al acertar (regla: siempre en contexto).
  const examples = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, pickExample(it.word.senses[it.senseIndex]?.sentences)])), [lesson]);

  const [showPinyin, setShowPinyin] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // El refuerzo en curso (null: práctica o resultado) y cuántos van.
  const [retry, setRetry] = useState<PairCard[][] | null>(null);
  const [retries, setRetries] = useState(0);
  const startedAt = useRef(clock());
  const sessionId = useRef<string | null>(null);
  const { touch, activeMs } = usePracticeClock(() => {});

  const board = retry ?? rounds;
  const extra = useMemo(() => pickSpares(board, practiced, spares ?? [], seededRng(seed + retries * 7 + 1)), [board, practiced, spares, seed, retries]);

  if (rounds.length === 0) return <PracticeEmpty reason="Emparejar necesita al menos dos palabras con significados distintos. Elige otra fuente." />;

  // Lo que se guarda al emparejar una palabra: ver comentario del archivo.
  const save = (card: PairCard, mistakes: number, hinted: boolean) => {
    touch();
    if (!signedIn || card.id.startsWith("n")) return;
    sessionId.current ??= crypto.randomUUID();
    // Con pista y sin fallos no se sabe si la conocía: no entra en la memoria.
    if (mistakes > 0 || !hinted) enqueueAnswer({ exercise: "emparejar", sessionId: sessionId.current, senseId: card.id, hit: mistakes === 0, detail: { kind: "word" } });
    // Primero se guarda en el teléfono y se manda cuando hay red: jugar no espera al servidor.
    if (mistakes === 0) {
      enqueueStudied({ sessionId: sessionId.current, senseId: card.id, activeMs: activeMs(), recognized: !hinted });
      return;
    }
    enqueueEvent({
      skill: "recognize",
      sessionId: sessionId.current,
      senseId: card.id,
      outcome: "wrong",
      rating: null,
      mistakes,
      strokesTotal: null,
      failedStrokes: [],
      usedHelp: hinted,
      msToFirstAction: null,
      msTotal: clock() - startedAt.current,
      activeMs: activeMs(),
    });
  };

  if (outcome && !retry) {
    return (
      <PracticeResults
        rows={practiced}
        items={itemsById(lesson)}
        missed={outcome.weak}
        pending={outcome.pending}
        reinforced={retries > 0}
        current="emparejar"
        onReinforce={() => {
          setRetry(buildReinforcement(practiced.filter((c) => outcome.pending.has(c.id)), practiced, seededRng(seed + retries)));
          setRetries(retries + 1);
        }}
      />
    );
  }

  return (
    <PairingRounds
      key={retry ? `retry-${retries}` : "main"}
      rounds={board}
      spares={extra}
      examples={examples}
      seed={seed + retries * 101}
      title={retry ? REINFORCE_TITLE : lesson.title}
      showPinyin={showPinyin}
      onShowPinyin={setShowPinyin}
      onMatch={retry ? undefined : save}
      onComplete={(weak) => {
        // Las de relleno no cuentan: solo sigue pendiente lo que ya lo estaba y volvió a costar.
        setOutcome(outcome ? { ...outcome, pending: new Set([...outcome.pending].filter((id) => weak.has(id))) } : { weak, pending: weak });
        setRetry(null);
      }}
    />
  );
}
