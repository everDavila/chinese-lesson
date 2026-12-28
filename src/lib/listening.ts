import type { Lesson } from "./lesson-types.ts";
import { splitPinyin, toneless, toneOf } from "./pinyin.ts";
import { shuffled } from "./pairing.ts";
import { ALIKE, likeness } from "./sound-likeness.ts";

// Ejercicio «Escuchar»: se oye una palabra y se elige su hanzi entre varias
// opciones. Lógica pura: arma las preguntas y sus distractores, que suenan parecido
// a la respuesta (Ever, 2026-12-28): si no, se acierta sin haber oído bien.

export type ListenCard = { id: string; hanzi: string; pinyin: string; meaning: string };
export type ListenQuestion = { card: ListenCard; /** Barajadas; incluyen la respuesta. */ options: ListenCard[] };

export const OPTION_COUNT = 3;
/** Cuántas parecidas se tienen en cuenta por palabra: se sortea entre ellas para que no salgan siempre las mismas. */
const NEAREST = 4;

/** El sonido sin tonos ni espacios: dos palabras con el mismo se oyen casi igual (homófonas), así que no sirven de distractor. */
export const sound = (pinyin: string) => splitPinyin(pinyin).map(toneless).join("");

/** Los tonos como suenan: un tercero delante de otro tercero suena como segundo. */
const heardTones = (pinyin: string) => {
  const tones = splitPinyin(pinyin).map(toneOf);
  return tones.map((t, i) => (t === 3 && tones[i + 1] === 3 ? 2 : t));
};

/** Dos palabras que solo cambian de tono y se distinguen al oírlas (买 / 卖). El tono neutro no cuenta: suelto casi no se oye así. */
export function toneRivals(a: string, b: string): boolean {
  if (splitPinyin(a).map(toneless).join(" ") !== splitPinyin(b).map(toneless).join(" ")) return false;
  const [x, y] = [heardTones(a), heardTones(b)];
  const changed = x.flatMap((t, i) => (t === y[i] ? [] : [t, y[i]]));
  return changed.length > 0 && changed.every((t) => t !== null && t >= 1 && t <= 4);
}

/** Palabras de HSK 2 o más que hay que haber visto para que salgan parejas de solo tono: una tanda (D33). */
export const TONES_FROM = 10;

/** Las palabras de una lección, como las pregunta el ejercicio. */
export const listenCards = (lesson: Lesson): ListenCard[] =>
  lesson.items.map((it, i) => ({
    id: it.senseId ?? `n${i}`,
    hanzi: it.word.hanzi,
    pinyin: it.word.senses[it.senseIndex]?.pinyin ?? "",
    meaning: it.word.senses[it.senseIndex]?.meaning.es ?? "",
  }));

/** Las de `pool` que pueden acompañar a `card`, de la que más suena como ella a la que menos (desempate al azar), sin dos que suenen igual. Con `tones`, entra una que solo cambia de tono. */
function ranked(card: ListenCard, pool: readonly ListenCard[], rng: () => number, tones: boolean): { card: ListenCard; score: number }[] {
  const own = sound(card.pinyin);
  const taken = new Set(tones ? [] : [own]);
  return shuffled(pool, rng)
    .filter((c) => c.hanzi !== card.hanzi && (sound(c.pinyin) !== own || toneRivals(card.pinyin, c.pinyin)))
    .map((c) => ({ card: c, score: likeness(card.pinyin, c.pinyin) }))
    .sort((a, b) => b.score - a.score)
    .filter(({ card: c }) => !taken.has(sound(c.pinyin)) && !!taken.add(sound(c.pinyin)));
}

/** De todo lo que el alumno ya vio, solo lo que suena como alguna de `cards`: es lo que viaja a la pantalla. */
export function soundAlikes(cards: readonly ListenCard[], seen: readonly ListenCard[], rng: () => number, tones = false): ListenCard[] {
  const usable = seen.filter((c) => c.pinyin && c.meaning);
  const near = cards.flatMap((card) => (card.pinyin ? ranked(card, usable, rng, tones).slice(0, NEAREST).filter((r) => r.score >= ALIKE).map((r) => r.card) : []));
  return [...new Map(near.map((c) => [c.id, c])).values()];
}

/**
 * Una pregunta por palabra, con `count - 1` distractores de la práctica o de `others` (ya vistas).
 * Van primero las que suenan parecido, sorteadas entre las más cercanas; si no alcanzan, las menos
 * lejanas. Un distractor no repite el hanzi ni suena igual que la respuesta ni que otra opción;
 * con `tones` (desde HSK 2, D33), una puede cambiar solo de tono (买 / 卖). Una palabra sin ningún distractor posible se omite.
 */
export function buildQuestions(cards: readonly ListenCard[], rng: () => number, count = OPTION_COUNT, others: readonly ListenCard[] = [], tones = false): ListenQuestion[] {
  const seen = new Set<string>();
  const fresh = (c: ListenCard) => !!c.pinyin && !seen.has(c.hanzi) && !!seen.add(c.hanzi);
  const unique = cards.filter(fresh);
  const pool = [...unique, ...others.filter(fresh)];
  return unique.flatMap((card) => {
    const near = ranked(card, pool, rng, tones);
    const alike = near.slice(0, NEAREST).filter((r) => r.score >= ALIKE);
    const distractors = [...shuffled(alike, rng), ...near.filter((r) => !alike.includes(r))].slice(0, count - 1).map((r) => r.card);
    if (distractors.length === 0) return [];
    return [{ card, options: shuffled([card, ...distractors], rng) }];
  });
}
