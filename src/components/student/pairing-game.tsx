"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lesson } from "@/lib/lesson-types";
import { enqueueEvent, enqueueStudied } from "@/lib/outbox";
import { buildReinforcement, buildRounds, seedFrom, seededRng, type PairCard } from "@/lib/pairing";
import { PairingResults } from "./pairing-results";
import { PairingRounds } from "./pairing-rounds";
import { PracticeEmpty } from "./practice/practice-shell";
import { clock, usePracticeClock } from "./use-practice-clock";

// Ejercicio «Emparejar»: une cada hanzi con su significado (toca uno y luego el otro, en
// cualquier orden). Todas las rondas van seguidas y el resultado sale una sola vez, al
// final; desde ahí se pueden practicar solo los errores, las veces que haga falta.
//
// Es reconocimiento con apoyo visual, más fácil que la tarjeta, así que NO sube el
// intervalo de repaso: acertar a la primera marca la palabra como vista, la deja para
// mañana y suma tiempo a la sesión; con pista queda vista pero no reconocida (no se
// aplaza); fallar la deja frágil, como en la tarjeta. Practicar errores no guarda nada.

/** Resultado de la práctica: las que costaron y, de esas, las que faltan recuperar. */
type Outcome = { weak: ReadonlySet<string>; pending: ReadonlySet<string> };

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
  const items = useMemo(() => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, it])), [lesson]);
  const rounds = useMemo(() => buildRounds(cards), [cards]);
  const practiced = useMemo(() => rounds.flat(), [rounds]);
  const seed = useMemo(() => seedFrom(cards.map((c) => c.id).join(",")), [cards]);

  const [showPinyin, setShowPinyin] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // El refuerzo en curso (null: práctica o resultado) y cuántos van.
  const [retry, setRetry] = useState<PairCard[][] | null>(null);
  const [retries, setRetries] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const startedAt = useRef(clock());
  const sessionId = useRef<string | null>(null);
  const { touch, activeMs } = usePracticeClock(() => {});

  // Al cambiar de pantalla se vuelve arriba; en el resultado, además, el foco va al título.
  const showingResults = !!outcome && !retry;
  useEffect(() => {
    if (!outcome) return;
    window.scrollTo({ top: 0 });
    if (showingResults) heading.current?.focus({ preventScroll: true });
  }, [outcome, showingResults]);

  if (rounds.length === 0) return <PracticeEmpty reason="Emparejar necesita al menos dos palabras con significados distintos. Elige otra fuente." />;

  // Lo que se guarda al emparejar una palabra: ver comentario del archivo.
  const save = (card: PairCard, mistakes: number, hinted: boolean) => {
    touch();
    if (!signedIn || card.id.startsWith("n")) return;
    sessionId.current ??= crypto.randomUUID();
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
      <PairingResults
        cards={practiced}
        items={items}
        weak={outcome.weak}
        pending={outcome.pending}
        reinforced={retries > 0}
        headingRef={heading}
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
      rounds={retry ?? rounds}
      seed={seed + retries * 101}
      title={lesson.title}
      heading={retry ? "Practica tus errores" : "Encuentra las parejas"}
      instruction={retry ? "Solo las que te costaron: une cada palabra con su significado" : "Une cada palabra con su significado"}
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
