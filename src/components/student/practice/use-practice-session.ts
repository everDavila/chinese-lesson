"use client";

import { useRef, useState } from "react";
import { recordSessionTime } from "@/actions/student";
import type { AnswerDetail, AnswerExercise } from "@/lib/answer-memory";
import { noteHomeChange } from "@/lib/home-freshness";
import { enqueueAnswer, enqueueEvent, enqueueStudied } from "@/lib/outbox";
import { NOT_READING } from "@/lib/srs";
import { clock, usePracticeClock } from "../use-practice-clock";
import { useClassFlow } from "./class-flow";
import { stepPosition, type MixedStep } from "./mixed-step";

// Recorrido común de los ejercicios de Practicar con una respuesta por pregunta:
// la tanda, las falladas a la primera para el resultado, terminar, reforzar y el registro.
// 10 son 10 (Ever, 2026-12-27): lo fallado NO vuelve a la tanda; el resultado lo muestra y
// ofrece reforzarlo, que es otra tanda aparte (`results.onReinforce`) solo con lo pendiente.
//
// Registro (solo con sesión, a la primera y con sentido real, no los ids `n…` de
// ejemplo): acertar marca la palabra como vista, la deja para mañana y suma tiempo, sin subir
// el intervalo (es reconocimiento con apoyo); fallar la deja frágil, salvo en los que no son leerla (oír,
// ordenar, teclear) si la tarjeta ya se ganó sus días (afterOtherMiss, src/lib/srs.ts). Con `record: "time"` (Tonos:
// el tono no es reconocer la palabra) solo suma tiempo a la sesión, en cada respuesta.
// Reforzar no guarda nada de las palabras: cuenta la primera respuesta.
//
// Aparte, cada primera respuesta (también los aciertos) va a la memoria de respuestas con el tipo de
// error (`detail`): de ahí sale «Lo que te cuesta» (src/lib/answer-memory.ts).
//
// El ejercicio solo dice qué pregunta es de qué palabra (`card`) y, al corregir,
// si acertó (`answer(hit)`). Con `reorder`, la pregunta que se refuerza trae sus
// opciones en otro sitio (src/lib/reorder.ts): no se responde por la posición.
//
// Con `step` es un tramo de una práctica mezclada (practice/mixed-step.ts): la cabecera cuenta sobre la
// sesión entera y, al terminar el tramo, avisa en vez de mostrar el final propio.

export function usePracticeSession<Q, C extends { id: string }>({
  initial,
  card,
  signedIn,
  exercise,
  record = "word",
  reorder,
  step,
}: {
  initial: readonly Q[];
  card: (question: Q) => C;
  signedIn: boolean;
  /** Con qué nombre se guarda en la memoria de respuestas; null = no se guarda (la respuesta la marca el alumno). */
  exercise: AnswerExercise | null;
  record?: "word" | "time";
  /** La misma pregunta con las opciones cambiadas de sitio, para cuando se refuerza. */
  reorder?: (question: Q) => Q;
  step?: MixedStep;
}) {
  const [queue, setQueue] = useState<readonly Q[]>(initial);
  // Los refuerzos que van; en curso si `reinforcing`.
  const [rounds, setRounds] = useState(0);
  const [reinforcing, setReinforcing] = useState(false);
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [index, setIndex] = useState(0);
  const [firstMisses, setFirstMisses] = useState<C[]>([]);
  const [finished, setFinished] = useState(false);
  const sessionId = useRef<string | null>(step?.sessionId ?? null);
  const startedAt = useRef(clock());
  // Cuándo apareció la pregunta en curso: la memoria guarda lo que tardó cada una.
  const shownAt = useRef(clock());
  const saves = useRef<Promise<unknown>>(Promise.resolve());
  const { touch, activeMs } = usePracticeClock(() => {});
  const classId = useClassFlow()?.classId;

  const question = queue[index] as Q | undefined;
  const current = question === undefined ? undefined : card(question);
  const count = queue.length;

  const answer = (hit: boolean, detail?: AnswerDetail) => {
    if (question === undefined || current === undefined) return;
    touch();
    // En la práctica se apunta lo fallado; en el refuerzo, lo que ya salió bien deja de estar pendiente.
    if (reinforcing) {
      if (hit) setPending(new Set([...pending].filter((id) => id !== current.id)));
    } else if (!hit) {
      setFirstMisses([...firstMisses, current]);
      setPending(new Set([...pending, current.id]));
    }
    if (!signedIn) return;
    sessionId.current ??= crypto.randomUUID();
    if (exercise && !reinforcing && !current.id.startsWith("n")) {
      enqueueAnswer({ exercise, sessionId: sessionId.current, senseId: current.id, hit, detail, classId, msTotal: Math.round(clock() - shownAt.current) });
    }
    if (record === "time") {
      const input = { sessionId: sessionId.current, activeMs: activeMs() };
      saves.current = saves.current.then(() => recordSessionTime(input)).catch(() => false);
      noteHomeChange(saves.current);
      return;
    }
    if (reinforcing || current.id.startsWith("n")) return;
    if (hit) {
      enqueueStudied({ sessionId: sessionId.current, senseId: current.id, activeMs: activeMs(), recognized: true });
      return;
    }
    enqueueEvent({
      skill: "recognize",
      notReading: exercise !== null && NOT_READING.includes(exercise),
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
    });
  };

  /** Pasa a la siguiente pregunta, o termina si era la última. Devuelve si sigue. */
  const next = () => {
    touch();
    if (index === count - 1) {
      if (step) {
        const missed = new Set(firstMisses.map((c) => c.id));
        step.onFinish(initial.map((q) => card(q).id).map((id) => ({ id, hit: !missed.has(id) })));
        return false;
      }
      setFinished(true);
      return false;
    }
    setIndex(index + 1);
    shownAt.current = clock();
    return true;
  };

  /** Otra tanda, solo con lo pendiente y con las opciones en otro sitio que la vez anterior. */
  const reinforce = () => {
    const again = (q: Q) => Array.from({ length: rounds + 1 }).reduce<Q>((x) => (reorder ? reorder(x) : x), q);
    setQueue(initial.filter((q) => pending.has(card(q).id)).map(again));
    setRounds(rounds + 1);
    setReinforcing(true);
    setIndex(0);
    setFinished(false);
  };

  /** Vuelve a la pregunta anterior (para revisar lo ya corregido). */
  const back = () => {
    touch();
    if (index > 0) setIndex(index - 1);
  };

  const shown = stepPosition(step, index, count);
  return {
    question,
    index,
    count,
    /** Lo que muestra la cabecera: en un tramo, la posición en la sesión entera. */
    shown,
    isLast: shown.isLast,
    finished,
    /** Si lo que hay en pantalla es la tanda de refuerzo. */
    reinforcing,
    /** Todo lo practicado, en su orden. */
    cards: initial.map(card),
    /** Lo que <PracticeResults> necesita de la sesión. */
    results: { missed: new Set(firstMisses.map((c) => c.id)), pending, reinforced: rounds > 0, onReinforce: reinforce },
    answer,
    next,
    back,
    touch,
  };
}
