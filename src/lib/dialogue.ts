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

/** Quién habla, al margen del diálogo. En HSK 3 no se dice quién es. */
export const whoSays = (speaker?: string) => (!speaker ? "Te dicen" : speaker.startsWith("Una") ? "Ella" : "Él");

const HAN = /\p{Script=Han}+/gu;
/** Las piezas seguidas de una frase que forman `text`. */
function piecesOf({ pieces }: ReadingLine, text: string): number[] {
  for (let from = 0; from < pieces.length; from++) {
    let to = from;
    let joined = "";
    while (to < pieces.length && joined.length < text.length) joined += pieces[to++];
    if (joined === text) return Array.from({ length: to - from }, (_, i) => from + i);
  }
  return [];
}

/**
 * Lo que une la pregunta con su respuesta (做什么 → 看书), en posiciones de `pieces`. Sale del porqué de la correcta, que
 * ya nombra esas palabras: no hay que escribir nada aparte. Si el porqué no nombra las de una frase, esa queda sin marcar.
 */
export function linkMarks(turn: Turn): { ask: ReadonlySet<number>; reply: ReadonlySet<number> } {
  const { line, why } = turn.options[turn.answer];
  const ask = new Set<number>();
  const reply = new Set<number>();
  for (const [word] of why.matchAll(HAN)) {
    const heard = piecesOf(turn.ask, word);
    if (heard.length) heard.forEach((i) => ask.add(i));
    else piecesOf(line, word).forEach((i) => reply.add(i));
  }
  return { ask, reply };
}
