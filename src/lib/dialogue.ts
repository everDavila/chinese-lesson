import type { ReadingLine } from "./reading";

// «Responde» (BRIEF-RESPONDE.md): formato de contenido/dialogos/*.json. Los revisa scripts/dialogos-validar.mjs.

export type Reply = {
  line: ReadingLine;
  /** Por qué responde o por qué no, según lo que se oyó. */
  why: string;
};

export type Turn = {
  /** Lo que te dicen. Desde el segundo turno, reaccionan a la respuesta correcta del anterior. */
  ask: ReadingLine;
  options: Reply[];
  /** Posición de la que responde. */
  answer: number;
};

export type Dialogue = {
  id: string;
  level: number;
  status: string;
  /** Dónde estás y quién te habla, nunca lo que quieres decir: eso regalaría la respuesta. HSK 2 solo dice quién; HSK 3, nada. */
  place?: string;
  speaker?: string;
  turns: Turn[];
};

/** Cuántas se acertaron y cuántas de esas solo de oído (`helped`: posiciones en que se leyó lo que decían o se usó el pinyin). */
export function score(turns: readonly Turn[], answers: readonly number[], helped: ReadonlySet<number>) {
  const right = turns.flatMap((t, i) => (answers[i] === t.answer ? [i] : []));
  return { right: right.length, byEar: right.filter((i) => !helped.has(i)).length };
}

/** «Entendiste 3 solo de oído.» */
export const earSummary = (byEar: number) => (byEar === 0 ? "Ninguna fue solo de oído." : `Entendiste ${byEar} solo de oído.`);

/** Conversaciones por tanda: a dos turnos cada una, ocho respuestas. */
export const REPLY_SIZE = 4;

/** Con qué nombre se guarda cada respuesta en la memoria (`item`). */
export const replyItem = (dialogue: string, turn: number) => `${dialogue}#${turn + 1}`;
