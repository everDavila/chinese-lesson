import { toneless, withTone } from "./pinyin.ts";

// Ejercicio «Pinyin»: se ve la palabra y se escribe su pinyin. Lógica pura que
// lee lo escrito (con marcas de tono o con números, «ni3hao3») y lo compara.

/** «ni3 hao3» → «nǐ hǎo», «lv4» → «lǜ». Lo que ya lleva marcas no cambia (salvo v → ü). */
export function normalizeTyped(input: string): string {
  const base = input.trim().toLowerCase().normalize("NFC").replace(/[’`]/g, "'");
  return base.replace(/([a-zü]+)([1-5])/g, (_, syllable: string, tone: string) => withTone(syllable.replaceAll("v", "ü"), Number(tone) as 1 | 2 | 3 | 4 | 5)).replaceAll("v", "ü");
}

/** Solo las sílabas: «Xī'ān», «Xī’ān», «xī ān» y «xīān» son lo mismo, y «dì-yī» es «dìyī». */
const squash = (s: string) => s.replace(/['’ʼ`\s.-]+/g, "");

export type PinyinVerdict = "right" | "tones" | "wrong";

/**
 * «right»: igual, tonos incluidos. «tones»: las letras están pero algún tono no
 * (o falta). «wrong»: otras letras. Lo vacío es «wrong». Si el catálogo guarda dos
 * lecturas («shéi/shuí»), vale cualquiera.
 */
export function judgePinyin(typed: string, expected: string): PinyinVerdict {
  const a = squash(normalizeTyped(typed));
  if (!a) return "wrong";
  const readings = expected.toLowerCase().normalize("NFC").split("/").map(squash);
  if (readings.includes(a)) return "right";
  return readings.some((b) => toneless(a) === toneless(b)) ? "tones" : "wrong";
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
