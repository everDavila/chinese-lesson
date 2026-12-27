"use client";

import { useRef, useState } from "react";
import { markStudied, recordPracticeEvent, recordSessionTime } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";
import { clock, usePracticeClock } from "../use-practice-clock";

// Recorrido común de los ejercicios de Practicar con una respuesta por pregunta:
// la cola, la pregunta fallada que vuelve UNA vez al final (sin contar de nuevo),
// las falladas a la primera para el resumen, terminar y el registro.
//
// Registro (solo con sesión, a la primera y con sentido real, no los ids `n…` de
// ejemplo): acertar marca la palabra como vista, la deja para mañana y suma tiempo, sin subir
// el intervalo (es reconocimiento con apoyo); fallar la deja frágil. Con `record: "time"` (Tonos:
// el tono no es reconocer la palabra) solo suma tiempo a la sesión, en cada respuesta.
//
// El ejercicio solo dice qué pregunta es de qué palabra (`card`) y, al corregir,
// si acertó (`answer(hit)`). Con `reorder`, la pregunta que vuelve al final trae sus
// opciones en otro sitio (src/lib/reorder.ts): no se responde por la posición.

export function usePracticeSession<Q, C extends { id: string }>({
  initial,
  card,
  signedIn,
  record = "word",
  reorder,
}: {
  initial: readonly Q[];
  card: (question: Q) => C;
  signedIn: boolean;
  record?: "word" | "time";
  /** La misma pregunta con las opciones cambiadas de sitio, para cuando vuelve. */
  reorder?: (question: Q) => Q;
}) {
  const [queue, setQueue] = useState<readonly Q[]>(initial);
  const [index, setIndex] = useState(0);
  const [firstMisses, setFirstMisses] = useState<C[]>([]);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(null);
  const startedAt = useRef(clock());
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});

  const question = queue[index] as Q | undefined;
  const current = question === undefined ? undefined : card(question);
  const count = queue.length;
  const isRetry = current !== undefined && queue.slice(0, index).some((q) => card(q).id === current.id);

  const answer = (hit: boolean) => {
    if (question === undefined || current === undefined) return;
    touch();
    if (!hit && !isRetry) {
      setFirstMisses([...firstMisses, current]);
      setQueue([...queue, reorder ? reorder(question) : question]);
    }
    if (!signedIn) return;
    sessionId.current ??= crypto.randomUUID();
    if (record === "time") {
      const input = { sessionId: sessionId.current, activeMs: activeMs() };
      saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
      noteHomeChange(saves.current);
      return;
    }
    if (isRetry || current.id.startsWith("n")) return;
    if (hit) {
      noteHomeChange(markStudied({ sessionId: sessionId.current, senseId: current.id, activeMs: activeMs(), recognized: true }));
      return;
    }
    noteHomeChange(recordPracticeEvent({
      skill: "recognize",
      sessionId: sessionId.current,
      senseId: current.id,
      outcome: "wrong",
      rating: null,
      mistakes: 1,
      strokesTotal: null,
      failedStrokes: [],
      usedHelp: false,
      msToFirstAction: null,
      msTotal: clock() - startedAt.current,
      activeMs: activeMs(),
    }));
  };

  /** Pasa a la siguiente pregunta, o termina si era la última. Devuelve si sigue. */
  const next = () => {
    touch();
    if (index === count - 1) {
      setFinished(true);
      return false;
    }
    setIndex(index + 1);
    return true;
  };

  /** Vuelve a la pregunta anterior (para revisar lo ya corregido). */
  const back = () => {
    touch();
    if (index > 0) setIndex(index - 1);
  };

  return {
    question,
    index,
    count,
    isRetry,
    isLast: index === count - 1,
    finished,
    /** Preguntas distintas (sin contar las que vuelven al final). */
    total: initial.length,
    /** Ids de las palabras practicadas: la pantalla final las ofrece con tarjetas. */
    words: initial.map((q) => card(q).id),
    firstMisses,
    answer,
    next,
    back,
    touch,
  };
}
