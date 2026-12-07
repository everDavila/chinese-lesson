import { splitPinyin, toneOf, withTone } from "./pinyin.ts";

// Ejercicio «Tonos»: se oye una palabra y se elige el tono de cada sílaba.
// Lógica pura, probable sin navegador.

export type Tone = 1 | 2 | 3 | 4 | 5;
export const TONES: readonly Tone[] = [1, 2, 3, 4, 5];

export type ToneItem = {
  id: string;
  hanzi: string;
  meaning: string;
  /** Pinyin completo con marcas, para mostrarlo al corregir. */
  pinyin: string;
  /** Sílabas sin marca de tono («rén shi» → «ren», «shi»). */
  syllables: string[];
  /** El tono correcto de cada sílaba. */
  answer: Tone[];
};

const MAX_SYLLABLES = 4;

/**
 * La palabra como pregunta de tonos, o null si no sirve: sin sílabas o con más de
 * cuatro, con 一 o 不 (cambian de tono según lo que sigue) o con dos tonos 3
 * seguidos (el primero suena como 2). En esos casos lo que se oye no coincide con
 * el pinyin escrito y la pregunta engañaría.
 */
export function toneItem(input: { id: string; hanzi: string; meaning: string; pinyin: string }): ToneItem | null {
  const parts = splitPinyin(input.pinyin);
  if (parts.length === 0 || parts.length > MAX_SYLLABLES) return null;
  if (/[一不]/.test(input.hanzi)) return null;
  const answer = parts.map(toneOf);
  if (answer.some((t, i) => t === 3 && answer[i + 1] === 3)) return null;
  return { ...input, syllables: parts.map((p) => withTone(p, 5)), answer };
}

/** Qué sílabas acertó: una por sílaba. Una sílaba sin elegir cuenta como fallo. */
export function gradeTones(answer: readonly Tone[], given: readonly (Tone | null)[]): boolean[] {
  return answer.map((t, i) => given[i] === t);
}

export const allRight = (grade: readonly boolean[]) => grade.length > 0 && grade.every(Boolean);
