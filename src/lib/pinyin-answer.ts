import { toneless, withTone } from "./pinyin.ts";

// Ejercicio «Pinyin»: se ve la palabra y se escribe su pinyin. Lógica pura que
// lee lo escrito (con marcas de tono o con números, «ni3hao3») y lo compara.

/** «ni3 hao3» → «nǐ hǎo», «lv4» → «lǜ». Lo que ya lleva marcas no cambia (salvo v → ü). */
export function normalizeTyped(input: string): string {
  const base = input.trim().toLowerCase().normalize("NFC").replace(/[’`]/g, "'");
  return base.replace(/([a-zü]+)([1-5])/g, (_, syllable: string, tone: string) => withTone(syllable.replaceAll("v", "ü"), Number(tone) as 1 | 2 | 3 | 4 | 5)).replaceAll("v", "ü");
}

/** Sin espacios ni apóstrofos: «Xī'ān», «xī ān» y «xīān» son lo mismo. */
const squash = (s: string) => s.replace(/['\s]+/g, "");

export type PinyinVerdict = "right" | "tones" | "wrong";

/**
 * «right»: igual, tonos incluidos. «tones»: las letras están pero algún tono no
 * (o falta). «wrong»: otras letras. Lo vacío es «wrong».
 */
export function judgePinyin(typed: string, expected: string): PinyinVerdict {
  const a = squash(normalizeTyped(typed));
  const b = squash(expected.toLowerCase().normalize("NFC"));
  if (!a) return "wrong";
  if (a === b) return "right";
  return toneless(a) === toneless(b) ? "tones" : "wrong";
}

export type PinyinCard = { id: string; hanzi: string; pinyin: string; meaning: string };

/** Una pregunta por palabra, sin repetir hanzi; una palabra sin pinyin se omite. */
export function buildQuestions(cards: readonly PinyinCard[]): PinyinCard[] {
  const seen = new Set<string>();
  return cards.filter((c) => {
    if (!c.pinyin.trim() || seen.has(c.hanzi)) return false;
    seen.add(c.hanzi);
    return true;
  });
}
