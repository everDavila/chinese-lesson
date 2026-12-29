import { bareSense } from "./choose-text.ts";
import { shuffled } from "./pairing.ts";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado,
// o se lee el significado y se elige su hanzi. Lógica pura: arma las preguntas,
// la dirección de cada una y los distractores.

export type ChooseCard = { id: string; hanzi: string; pinyin: string; meaning: string };
export type ChooseDirection = "hanzi-meaning" | "meaning-hanzi";
export type ChooseQuestion = {
  card: ChooseCard;
  direction: ChooseDirection;
  /** Barajadas; incluyen la respuesta. */
  options: ChooseCard[];
};

export const OPTION_COUNT = 4;

/** Las acepciones de un significado («amar; gustar mucho» → «amar», «gustar mucho»), en minúsculas y sin artículo. */
const senses = (meaning: string) => meaning.split(/[;,/]/).map(bareSense).filter(Boolean);

/** Una acepción es la otra, o la otra más algo («gustar» y «gustar mucho»): las dos serían correctas. */
const same = (a: string, b: string) => a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `);

/** Dos significados con una acepción en común no sirven de distractor entre sí. */
export const overlaps = (a: string, b: string) => {
  const other = senses(b);
  return senses(a).some((s) => other.some((o) => same(s, o)));
};

/**
 * Una pregunta por palabra, alternando la dirección (la primera pregunta va de
 * hanzi a significado). Un distractor no repite el hanzi ni comparte acepción con
 * la respuesta. Una palabra sin significado, o sin ningún distractor, se omite.
 */
export function buildQuestions(cards: readonly ChooseCard[], rng: () => number, count = OPTION_COUNT): ChooseQuestion[] {
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (!c.meaning.trim() || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
  const questions = unique.flatMap((card) => {
    const pool = unique.filter((c) => c.hanzi !== card.hanzi && !overlaps(c.meaning, card.meaning));
    const distractors = shuffled(pool, rng).slice(0, count - 1);
    return distractors.length === 0 ? [] : [{ card, options: shuffled([card, ...distractors], rng) }];
  });
  return questions.map((q, i) => ({ ...q, direction: i % 2 === 0 ? "hanzi-meaning" : "meaning-hanzi" }));
}
