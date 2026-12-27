import { blank } from "./cloze.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin, toneless } from "./pinyin.ts";
import type { SentenceEntry } from "./practice-sentences.ts";

// Ejercicio «Teclea la palabra»: una frase con hueco y su traducción; se escribe el pinyin de la
// palabra (sin tonos, como en un teclado) y luego se elige cada carácter entre los que suenan
// igual. Con teclado chino se escribe la palabra directamente. Lógica pura.

/** Sílaba sin tono, tal como se teclea (lǜ → «lv») → caracteres que se leen así. */
export type SyllableIndex = ReadonlyMap<string, readonly string[]>;
export type TypeSyllable = { typed: string; /** Barajados; incluyen el correcto. */ options: string[] };
export type TypeQuestion = { card: SentenceEntry; before: string; after: string; syllables: TypeSyllable[] };

export const MAX_OPTIONS = 5;

/** Solo las letras que se teclean: sin tonos, números, espacios ni apóstrofos, y la ü como «v». */
export const typedForm = (text: string): string => toneless(text.normalize("NFD").replace(/u\u0308/gi, "v")).replace(/[^a-z]/g, "");

/** Los caracteres por sílaba, en el orden en que llegan y sin repetir. */
export function indexSyllables(chars: Iterable<string>, info: Readonly<Record<string, { pinyin: string[] } | undefined>>): SyllableIndex {
  const out = new Map<string, string[]>();
  for (const ch of new Set(chars)) {
    for (const syllable of new Set((info[ch]?.pinyin ?? []).map(typedForm))) {
      if (syllable) out.set(syllable, [...(out.get(syllable) ?? []), ch]);
    }
  }
  return out;
}

/** Cada carácter de la palabra con otros que suenan igual. null si no hay una sílaba por carácter (erhua: 玩儿 wánr). */
export function syllablesOf(hanzi: string, pinyin: string, index: SyllableIndex, rng: () => number): TypeSyllable[] | null {
  const chars = [...hanzi];
  const parts = splitPinyin(pinyin).map(typedForm);
  if (parts.length !== chars.length) return null;
  return parts.map((typed, i) => ({
    typed,
    options: shuffled([chars[i], ...(index.get(typed) ?? []).filter((c) => c !== chars[i]).slice(0, MAX_OPTIONS - 1)], rng),
  }));
}

/** `n` preguntas de un nivel, una por palabra, con una frase donde la palabra sale una sola vez. */
export function buildQuestions(pool: readonly SentenceEntry[], level: number, n: number, index: SyllableIndex, rng: () => number): TypeQuestion[] {
  const usable = new Map<string, { card: SentenceEntry; before: string; after: string }[]>();
  for (const card of pool) {
    const parts = card.level === level && card.meaning ? blank(card.zh, card.hanzi) : null;
    // La frase tiene que decir algo más que la palabra.
    if (parts && card.tiles.length >= 3) usable.set(card.hanzi, [...(usable.get(card.hanzi) ?? []), { card, ...parts }]);
  }
  const out: TypeQuestion[] = [];
  for (const list of shuffled([...usable.values()], rng)) {
    if (out.length === n) break;
    const pick = list[Math.floor(rng() * list.length)];
    const syllables = syllablesOf(pick.card.hanzi, pick.card.pinyin, index, rng);
    if (syllables) out.push({ ...pick, syllables });
  }
  return out;
}

/** Lo elegido hasta ahora, más las sílabas que siguen con un solo carácter posible: ahí no hay nada que elegir. */
export function fillForced(picked: readonly string[], syllables: readonly TypeSyllable[]): string[] {
  const out = [...picked];
  while (out.length < syllables.length && syllables[out.length].options.length === 1) out.push(syllables[out.length].options[0]);
  return out;
}

/** Deshace la última elección de verdad (y lo que se rellenó solo detrás de ella). */
export function undoPick(picked: readonly string[], syllables: readonly TypeSyllable[]): string[] {
  const last = picked.findLastIndex((_, i) => syllables[i].options.length > 1);
  return last < 0 ? [...picked] : picked.slice(0, last);
}

const HAN = /\p{Script=Han}/u;

/**
 * Lo escrito, contra la palabra: «word» si ya es la palabra en chino, «sound» si el pinyin es ese (falta
 * elegir los caracteres) y «wrong» si no.
 */
export function judgeTyped(typed: string, question: Pick<TypeQuestion, "card" | "syllables">): "word" | "sound" | "wrong" {
  if (HAN.test(typed)) return typed.replace(/\s+/g, "") === question.card.hanzi ? "word" : "wrong";
  return typedForm(typed) === question.syllables.map((s) => s.typed).join("") ? "sound" : "wrong";
}
