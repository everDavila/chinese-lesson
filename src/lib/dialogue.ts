import type { ReadingLine } from "./reading";

// «Responde» (BRIEF-RESPONDE.md): formato de contenido/dialogos/*.json. Los revisa scripts/dialogos-validar.mjs.

export type Reply = {
  line: ReadingLine;
  /** Por qué responde o por qué no, según lo que se oyó. */
  why: string;
};

export type Dialogue = {
  id: string;
  level: number;
  status: string;
  /** Lo que te dicen. */
  ask: ReadingLine;
  options: Reply[];
  /** Posición de la que responde. */
  answer: number;
};

/** Cuántas se acertaron y cuántas de esas sin leer lo que te decían (`peeked`: posiciones que se leyeron antes de responder). */
export function score(dialogues: readonly Dialogue[], answers: readonly number[], peeked: ReadonlySet<number>) {
  const right = dialogues.flatMap((d, i) => (answers[i] === d.answer ? [i] : []));
  return { right: right.length, byEar: right.filter((i) => !peeked.has(i)).length };
}

/** «Entendiste 3 solo de oído. Usaste el pinyin.» */
export const earSummary = (byEar: number, pinyin: boolean) => `${byEar === 0 ? "Ninguna fue solo de oído" : `Entendiste ${byEar} solo de oído`}.${pinyin ? " Usaste el pinyin." : ""}`;
