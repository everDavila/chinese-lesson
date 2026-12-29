import { overlaps } from "./choose.ts";
import { missHelp, splitMeaning } from "./choose-text.ts";
import { areTwins } from "./cloze-twins.ts";
import { segment } from "./order.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin } from "./pinyin.ts";
import type { Mark } from "./sentence-highlight.ts";

// Ejercicio «Completar»: una frase de ejemplo con la palabra tapada; se elige
// cuál va en el hueco. Lógica pura: elige la frase y arma las opciones, que son del mismo tipo
// de palabra que la respuesta (D35): si no, la gramática la delata sin entender la frase.

export type ClozeSentence = { zh: string; pinyin: string; es: string; master?: boolean; mark?: Mark };
export type ClozeCard = { id: string; hanzi: string; pinyin: string; meaning: string; sentences: readonly ClozeSentence[]; /** Qué tipo de palabra es (名, 动…), si se sabe. */ classes?: readonly string[] };
export type ClozeQuestion = {
  card: ClozeCard;
  sentence: ClozeSentence;
  /** Lo que va antes y después del hueco. */
  before: string;
  after: string;
  /** Barajadas; incluyen la respuesta. */
  options: ClozeCard[];
};

export const OPTION_COUNT = 4;
/** Cuántas palabras ya vistas se ofrecen por cada una de la tanda. */
const EXTRA = 3;

/** «名、（动）» → [名]: los tipos principales de una palabra. Los secundarios, entre paréntesis, no cuentan. */
export const wordClasses = (label: string | null | undefined): string[] =>
  (label ?? "").replace(/[（(].*?[)）]/g, "").split(/[、,，]/).map((s) => s.trim()).filter(Boolean);

const sameClass = (a: ClozeCard, b: ClozeCard) => !!a.classes?.some((c) => b.classes?.includes(c));

/** El significado sin aclaraciones: «entrar (hacia quien habla)» y «entrar (alejándose)» se traducen igual. Dos clasificadores no se confunden por llamarse así. */
const plain = (meaning: string) => meaning.replace(/\s*\([^)]*\)/g, "").split(";").filter((m) => !/^\s*(clasificador|partícula)/i.test(m)).join(";");

/** `other` no puede ser opción de `card`: es la misma, una contiene a la otra (学 y 学习) o podría valer también en la frase. */
export function clashes(card: ClozeCard, other: ClozeCard): boolean {
  if (card.hanzi.includes(other.hanzi) || other.hanzi.includes(card.hanzi)) return true;
  // 个 sirve para casi todo lo que se cuenta.
  if (other.hanzi === "个" && card.classes?.includes("量")) return true;
  return areTwins(card.hanzi, other.hanzi) || overlaps(plain(card.meaning), plain(other.meaning));
}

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

/**
 * ¿La palabra va suelta, o es un trozo de otra (读 en 读书, 名 en 名字)? Lo dicen los espacios del pinyin guardado.
 * Un 了, 着 o 过 pegado detrás no la hace otra palabra (坏了).
 * Si el pinyin no encaja con el chino (儿, cifras) no se sabe: se da por suelta.
 */
export function standsAlone(zh: string, pinyin: string, hanzi: string): boolean {
  const han = (s: string) => s.match(/\p{Script=Han}/gu)?.length ?? 0;
  const bounds = new Set([0]);
  let total = 0;
  for (const token of pinyin.split(/\s+/)) bounds.add((total += splitPinyin(token.replace(/[^\p{L}']/gu, "")).length));
  const at = zh.indexOf(hanzi);
  if (at < 0 || total !== han(zh)) return true;
  const start = han(zh.slice(0, at));
  const end = start + han(hanzi);
  return bounds.has(start) && (bounds.has(end) || (/[了着过]/.test(zh[at + hanzi.length] ?? "") && bounds.has(end + 1)));
}

/** La frase maestra si sirve; si no, la primera donde la palabra va suelta. Una que es solo el hueco («＿。») queda para cuando no hay otra. */
export function pickSentence(card: ClozeCard): (ClozeSentence & { before: string; after: string }) | null {
  const usable = card.sentences.flatMap((s) => {
    const parts = blank(s.zh, card.hanzi);
    return parts ? [{ ...s, ...parts }] : [];
  });
  const withContext = usable.filter((s) => /\p{Script=Han}/u.test(s.before + s.after));
  const best = withContext.length ? withContext : usable;
  return best.find((s) => s.master) ?? best.find((s) => standsAlone(s.zh, s.pinyin, card.hanzi)) ?? best[0] ?? null;
}

/** Las que pueden acompañar a `card`, de mejor a peor: del mismo tipo y largo, del mismo tipo, del mismo largo, las demás; al final, las que ya se leen en la frase (se descartan sin pensar). Entre iguales, al azar. */
function ranked(card: ClozeCard, pool: readonly ClozeCard[], rng: () => number, around = ""): ClozeCard[] {
  const score = (c: ClozeCard) => (around.includes(c.hanzi) ? -4 : 0) + 2 * Number(sameClass(card, c)) + Number(c.hanzi.length === card.hanzi.length);
  return shuffled(pool.filter((c) => !clashes(card, c)), rng).sort((a, b) => score(b) - score(a));
}

/** De todo lo que el alumno ya vio, unas pocas del mismo tipo que cada palabra de la tanda: es lo que viaja a la pantalla. */
export function clozeExtras(cards: readonly ClozeCard[], seen: readonly ClozeCard[], rng: () => number): ClozeCard[] {
  const batch = new Set(cards.map((c) => c.hanzi));
  const usable = seen.filter((c) => c.meaning && !batch.has(c.hanzi));
  const picked = cards.flatMap((card) => ranked(card, usable, rng).filter((c) => sameClass(card, c)).slice(0, EXTRA));
  return [...new Map(picked.map((c) => [c.hanzi, c])).values()];
}

/**
 * Una pregunta por palabra que tenga una frase con hueco, con `count - 1` opciones falsas de la práctica o de
 * `others` (ya vistas): del mismo tipo de palabra mientras las haya, y nunca una que también podría valer.
 * Sin ninguna opción falsa la palabra se omite.
 */
export function buildQuestions(cards: readonly ClozeCard[], rng: () => number, count = OPTION_COUNT, others: readonly ClozeCard[] = []): ClozeQuestion[] {
  const seen = new Set<string>();
  const fresh = (c: ClozeCard) => !seen.has(c.hanzi) && !!seen.add(c.hanzi);
  const unique = cards.filter(fresh);
  const pool = [...unique, ...others.filter(fresh)];
  return unique.flatMap((card) => {
    const sentence = pickSentence(card);
    if (!sentence) return [];
    const distractors = ranked(card, pool, rng, `${sentence.before} ${sentence.after}`).slice(0, count - 1);
    if (distractors.length === 0) return [];
    const { before, after, ...rest } = sentence;
    return [{ card, sentence: rest, before, after, options: shuffled([card, ...distractors], rng) }];
  });
}

/** Un trozo de frase partido entre palabras, con cada signo pegado a la palabra que lo lleva: por ahí puede cambiar de renglón. */
export function sentenceChunks({ before, after, card, sentence }: ClozeQuestion): { before: string[]; after: string[] } {
  const cut = segment(sentence.zh, sentence.pinyin, new Set([card.hanzi]));
  if (!cut) return { before: Array.from(before), after: Array.from(after) };
  // Dónde empieza cada palabra dentro de la frase.
  const starts = new Set<number>();
  let at = 0;
  for (const tile of cut.tiles) {
    at = sentence.zh.indexOf(tile.zh, at);
    starts.add(at);
    at += tile.zh.length;
  }
  const split = (text: string, offset: number) => {
    const out: string[] = [];
    for (let i = 0; i < text.length; i++) {
      if (out.length && !starts.has(offset + i)) out[out.length - 1] += text[i];
      else out.push(text[i]);
    }
    return out;
  };
  return { before: split(before, 0), after: split(after, before.length + card.hanzi.length) };
}

/** Un significado más largo que esto no cabe en la casilla: lo dice el panel. */
export const NOTE_MAX = 24;

/** Qué decir al fallar: como en «Elegir», salvo que lo que elegiste no quepa en su casilla (partículas); entonces, qué era. */
export function clozeHelp(card: ClozeCard, picked: ClozeCard, nuance?: string, pickedNuance?: string): string {
  const help = missHelp(card, picked, nuance, pickedNuance);
  const { main } = splitMeaning(picked.meaning);
  if (main.length <= NOTE_MAX || help.includes(picked.hanzi)) return help;
  const job = main.replace(/^partícula que /i, "");
  const text = job.length > 50 ? `${job.slice(0, job.lastIndexOf(" ", 46))}…` : `${job}.`;
  return job === main ? `${picked.hanzi}: ${text}` : `${picked.hanzi} ${text}`;
}
