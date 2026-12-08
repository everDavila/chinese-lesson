import { splitPinyin, toneless } from "./pinyin.ts";
import { shuffled } from "./pairing.ts";
import { toneVariants } from "./quiz.ts";

// Ejercicio «Sonidos»: pinyin → hanzi («bǎi», ¿cuál es?) y hanzi → pinyin
// (¿cómo suena 百?). Las opciones suenan parecido: primero palabras de la propia
// práctica con el mismo sonido y otro tono (bǎi / bái), luego las que comparten
// sílabas o letras, y en la pregunta de pinyin se completa con la misma sílaba
// en otros tonos. Lógica pura: arma las preguntas y sus distractores.

export type SoundCard = { id: string; hanzi: string; pinyin: string; meaning: string };
export type SoundDirection = "pinyin-hanzi" | "hanzi-pinyin";
export type SoundQuestion = {
  card: SoundCard;
  direction: SoundDirection;
  /** Barajadas; incluyen la respuesta. En «hanzi-pinyin» `id` es "tono:<pinyin>" si no es de una palabra de la práctica. */
  options: SoundCard[];
};

export const OPTION_COUNT = 4;
/** Con menos de tres opciones la pregunta es una moneda al aire: se omite. */
const MIN_OPTIONS = 3;

const syllables = (pinyin: string) => splitPinyin(pinyin).map(toneless);

/** Cuánto se parece el sonido de `other` al de `card`: mismo sonido sin tono > sílabas iguales > inicio y final. */
export function similarity(card: SoundCard, other: SoundCard): number {
  const a = syllables(card.pinyin);
  const b = syllables(other.pinyin);
  if (a.join("") === b.join("")) return 100;
  const sameSyllables = a.filter((s, i) => b[i] === s).length;
  const ja = a.join("");
  const jb = b.join("");
  const sameStart = ja[0] === jb[0] ? 1 : 0;
  const sameEnd = ja.slice(-2) === jb.slice(-2) ? 1 : 0;
  const sameLength = a.length === b.length ? 1 : 0;
  return sameSyllables * 10 + sameStart * 3 + sameEnd * 3 + sameLength;
}

/** Las palabras de `pool` que más suenan como `card`, de más a menos parecidas (desempate al azar). */
function bySimilarity(card: SoundCard, pool: readonly SoundCard[], rng: () => number): SoundCard[] {
  return shuffled(pool, rng)
    .map((c) => ({ c, s: similarity(card, c) }))
    .sort((x, y) => y.s - x.s)
    .map((x) => x.c);
}

/**
 * Una pregunta por palabra, alternando la dirección (la primera va de pinyin a
 * hanzi). En «pinyin-hanzi» ninguna opción tiene el mismo pinyin exacto que la
 * respuesta (con solo el pinyin a la vista habría dos correctas). En
 * «hanzi-pinyin» las opciones son pinyin distintos entre sí. Una palabra sin
 * pinyin, o sin opciones suficientes, se omite.
 */
export function buildQuestions(cards: readonly SoundCard[], rng: () => number, count = OPTION_COUNT): SoundQuestion[] {
  const seen = new Set<string>();
  const unique = cards.filter((c) => {
    if (!c.pinyin.trim() || splitPinyin(c.pinyin).length === 0 || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
  const out: SoundQuestion[] = [];
  for (const card of unique) {
    const direction: SoundDirection = out.length % 2 === 0 ? "pinyin-hanzi" : "hanzi-pinyin";
    const others = unique.filter((c) => c.hanzi !== card.hanzi && c.pinyin !== card.pinyin);
    const ranked = bySimilarity(card, others, rng);
    if (direction === "pinyin-hanzi") {
      if (ranked.length + 1 < MIN_OPTIONS) continue;
      out.push({ card, direction, options: shuffled([card, ...ranked.slice(0, count - 1)], rng) });
      continue;
    }
    // hanzi → pinyin: como mucho dos pinyin de otras palabras; el resto, la misma sílaba en otros tonos.
    const distractors: SoundCard[] = [];
    const taken = new Set([card.pinyin]);
    for (const c of ranked) {
      if (distractors.length >= 2) break;
      if (taken.has(c.pinyin)) continue;
      taken.add(c.pinyin);
      distractors.push(c);
    }
    for (const v of toneVariants(card.pinyin, rng) ?? []) {
      if (distractors.length >= count - 1) break;
      if (taken.has(v)) continue;
      taken.add(v);
      distractors.push({ id: `tono:${v}`, hanzi: "", pinyin: v, meaning: "" });
    }
    for (const c of ranked) {
      if (distractors.length >= count - 1) break;
      if (taken.has(c.pinyin)) continue;
      taken.add(c.pinyin);
      distractors.push(c);
    }
    if (distractors.length + 1 < MIN_OPTIONS) continue;
    out.push({ card, direction, options: shuffled([card, ...distractors], rng) });
  }
  return out;
}

