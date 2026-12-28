import { seededRng, shuffled } from "./pairing.ts";
import { splitPinyin, toneless } from "./pinyin.ts";
import type { SentenceEntry } from "./practice-sentences.ts";
import { matchHeard } from "./speaking-check.ts";

// «Habla» (BRIEF-HABLA.md): se lee una palabra en voz alta. Azure solo dice si se entendió; NO califica
// el tono: en la medición del 2026-12-27 dio por buenos 43 de 58 tonos mal dichos en palabras de dos sílabas
// (completa la palabra por contexto). El tono lo compara el alumno, oyéndose junto a la voz de referencia.

/** Tope de una grabación: el servidor acepta hasta 6 s. */
export const SPEAK_MAX_MS = 5800;

/** Dos sílabas o más y solo hanzi: con una sílaba suelta Azure se va a otra palabra (四 → 是). */
export const isSpeakable = (w: { hanzi: string; pinyin: string; meaning: string }) =>
  /^\p{Script=Han}{2,}$/u.test(w.hanzi) && splitPinyin(w.pinyin).length >= 2 && !!w.meaning;

/** Las palabras de un nivel que se pueden decir, una vez cada una, con su primera frase de ejemplo. */
export function speakableWords(entries: readonly SentenceEntry[], level?: number): SentenceEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => (level === undefined || e.level === level) && isSpeakable(e) && !seen.has(e.hanzi) && !!seen.add(e.hanzi));
}

export const pickSpeakWords = (entries: readonly SentenceEntry[], level: number, amount: number, seed: number): SentenceEntry[] =>
  shuffled(speakableWords(entries, level), seededRng(seed)).slice(0, amount);

export type Heard =
  | { status: "silence" }
  | { status: "understood" }
  /** Se oyó otra cosa: los hanzi que escribió Azure (puede ir vacío, si oyó otro idioma) y su lectura. */
  | { status: "other"; hanzi: string; pinyin: string };

/** Lo que oyó Azure, en sus dos escrituras: la de mostrar («20») y la literal («二十»). */
export function heardTexts(json: unknown): string[] {
  const r = (json ?? {}) as { DisplayText?: unknown; NBest?: unknown };
  const best = (Array.isArray(r.NBest) ? r.NBest[0] : undefined) as { Display?: unknown; Lexical?: unknown } | undefined;
  return [best?.Display, best?.Lexical, r.DisplayText].filter((t): t is string => typeof t === "string" && !!t.replace(/[\p{P}\s]/gu, ""));
}

/** ¿Se entendió la palabra? Vale con algo alrededor («朋友啊»), repetida, o escrita con homófonos exactos. */
export function judgeHeard(texts: readonly string[], word: { hanzi: string; pinyin: string }, readingsOf: (ch: string) => readonly string[]): Heard {
  if (!texts.length) return { status: "silence" };
  const hanOf = (t: string) => (t.match(/\p{Script=Han}/gu) ?? []).join("");
  if (texts.some((t) => hanOf(t).includes(word.hanzi) || matchHeard(t, word, readingsOf).ok)) return { status: "understood" };
  const hanzi = texts.map(hanOf).find(Boolean) ?? "";
  // De las lecturas de cada carácter, la que suena como la sílaba esperada en ese sitio; si no, la principal.
  const expected = splitPinyin(word.pinyin).map(toneless);
  const pinyin = [...hanzi].map((c, i) => { const all = readingsOf(c); return all.find((r) => toneless(r) === expected[i]) ?? all[0] ?? ""; }).filter(Boolean).join(" ");
  return { status: "other", hanzi, pinyin };
}
