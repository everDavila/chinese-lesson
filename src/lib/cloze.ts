import { shuffled } from "./pairing.ts";

// Ejercicio «Completar»: una frase de ejemplo con la palabra tapada; se elige
// cuál va en el hueco. Lógica pura: elige la frase y arma las opciones.

export type ClozeSentence = { zh: string; pinyin: string; es: string; master?: boolean };
export type ClozeCard = { id: string; hanzi: string; pinyin: string; meaning: string; sentences: readonly ClozeSentence[] };
export type ClozeQuestion = {
  card: ClozeCard;
  sentence: ClozeSentence;
  /** Lo que va antes y después del hueco. */
  before: string;
  after: string;
  /** Barajadas; incluyen la respuesta. */
  options: ClozeCard[];
};

export const OPTION_COUNT = 3;

/**
 * Parte la frase por la palabra. null si la palabra no aparece seguida o aparece
 * más de una vez: con una segunda aparición a la vista el hueco se delataría.
 */
export function blank(zh: string, hanzi: string): { before: string; after: string } | null {
  if (!hanzi) return null;
  const at = zh.indexOf(hanzi);
  if (at < 0 || zh.indexOf(hanzi, at + hanzi.length) >= 0) return null;
  return { before: zh.slice(0, at), after: zh.slice(at + hanzi.length) };
}

/** La frase maestra si sirve; si no, la primera con hueco posible. */
export function pickSentence(card: ClozeCard): (ClozeSentence & { before: string; after: string }) | null {
  const usable = card.sentences.flatMap((s) => {
    const parts = blank(s.zh, card.hanzi);
    return parts ? [{ ...s, ...parts }] : [];
  });
  return usable.find((s) => s.master) ?? usable[0] ?? null;
}

/**
 * Una pregunta por palabra que tenga una frase con hueco, con `count - 1`
 * distractores de otras palabras de la práctica. Un distractor no repite el
 * hanzi ni lo contiene (ni está contenido en él: 学 y 学习 se confundirían), y
 * se prefieren los de la misma longitud. Sin ningún distractor la palabra se omite.
 */
export function buildQuestions(cards: readonly ClozeCard[], rng: () => number, count = OPTION_COUNT): ClozeQuestion[] {
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
  return unique.flatMap((card) => {
    const sentence = pickSentence(card);
    if (!sentence) return [];
    const pool = unique.filter((c) => c.hanzi !== card.hanzi && !c.hanzi.includes(card.hanzi) && !card.hanzi.includes(c.hanzi));
    const sameLength = shuffled(pool.filter((c) => c.hanzi.length === card.hanzi.length), rng);
    const others = shuffled(pool.filter((c) => c.hanzi.length !== card.hanzi.length), rng);
    const distractors = [...sameLength, ...others].slice(0, count - 1);
    if (distractors.length === 0) return [];
    const { before, after, ...plain } = sentence;
    return [{ card, sentence: plain, before, after, options: shuffled([card, ...distractors], rng) }];
  });
}
