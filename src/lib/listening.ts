import { splitPinyin, toneless } from "./pinyin.ts";
import { shuffled } from "./pairing.ts";

// Ejercicio «Escuchar»: se oye una palabra y se elige su hanzi entre varias
// opciones. Lógica pura: arma las preguntas y sus distractores.

export type ListenCard = { id: string; hanzi: string; pinyin: string; meaning: string };
export type ListenQuestion = { card: ListenCard; /** Barajadas; incluyen la respuesta. */ options: ListenCard[] };

export const OPTION_COUNT = 3;

/** El sonido sin tonos ni espacios: dos palabras con el mismo se oyen casi igual (homófonas), así que no sirven de distractor. */
export const sound = (pinyin: string) => splitPinyin(pinyin).map(toneless).join("");

/**
 * Una pregunta por palabra, con `count - 1` distractores de otras palabras de la
 * práctica. Un distractor no repite el hanzi ni suena igual que la respuesta.
 * Una palabra sin al menos un distractor posible se omite: no habría qué elegir.
 */
export function buildQuestions(cards: readonly ListenCard[], rng: () => number, count = OPTION_COUNT): ListenQuestion[] {
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (!c.pinyin || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
  return unique.flatMap((card) => {
    const target = sound(card.pinyin);
    const pool = unique.filter((c) => c.hanzi !== card.hanzi && sound(c.pinyin) !== target);
    const distractors = shuffled(pool, rng).slice(0, count - 1);
    if (distractors.length === 0) return [];
    return [{ card, options: shuffled([card, ...distractors], rng) }];
  });
}
