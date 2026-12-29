import { splitPinyin } from "./pinyin.ts";
import { findMeaning } from "./sentence-highlight.ts";

// «Frases» (D42): al fallar, la frase que sonó y la elegida quedan frente a frente, con lo que cambia en
// tinta y lo común en gris, y el panel dice la palabra que las distingue. Lógica pura.

export type Ink = { text: string; ink: boolean };
export type Phrase = { zh: string; zhPinyin: string; /** Partida en palabras; vacía si no se dejó partir. */ tiles: readonly string[] };
export type KeyWord = { hanzi: string; meaning: string };

const isHan = (c: string) => /\p{Script=Han}/u.test(c);

/** Junta los trozos seguidos del mismo color; los espacios y signos van con lo que tienen delante. */
function join(parts: readonly Ink[]): Ink[] {
  const out: Ink[] = [];
  for (const p of parts) {
    const last = out.at(-1);
    if (last && last.ink === p.ink) last.text += p.text;
    else if (p.text) out.push({ ...p });
  }
  return out;
}

/** La frase, un trozo por palabra (para que ninguna se parta entre renglones) y los signos aparte. null si no cuadra. */
export function wordParts({ zh, tiles }: Pick<Phrase, "zh" | "tiles">, ink: (tile: string) => boolean): Ink[] | null {
  const out: Ink[] = [];
  let at = 0;
  for (const tile of tiles) {
    const start = zh.indexOf(tile, at);
    if (start < 0 || [...zh.slice(at, start)].some(isHan)) return null;
    if (start > at) out.push({ text: zh.slice(at, start), ink: false });
    out.push({ text: tile, ink: ink(tile) });
    at = start + tile.length;
  }
  if (!out.length || [...zh.slice(at)].some(isHan)) return null;
  return at < zh.length ? [...out, { text: zh.slice(at), ink: false }] : out;
}

/**
 * La frase y su pinyin en trozos: en tinta las palabras que la otra no tiene. Si alguna no se dejó partir, o el
 * pinyin no cuadra con los caracteres, ese renglón va entero en tinta: mejor sin señalar que señalar mal.
 */
export function comparePhrase(mine: Phrase, other: Phrase): { zh: Ink[]; pinyin: Ink[] } {
  const plain = { zh: [{ text: mine.zh, ink: true }], pinyin: [{ text: mine.zhPinyin, ink: true }] };
  const theirs = new Set(other.tiles);
  const zh = theirs.size ? wordParts(mine, (t) => !theirs.has(t)) : null;
  if (!zh) return plain;
  const inks = mine.tiles.flatMap((t) => [...t].map(() => !theirs.has(t)));

  const syllables = splitPinyin(mine.zhPinyin.replace(/[^\p{L}'’\s]/gu, " "));
  if (syllables.length !== inks.length) return { ...plain, zh };
  const pinyin: Ink[] = [];
  let from = 0;
  for (const [i, s] of syllables.entries()) {
    const start = mine.zhPinyin.indexOf(s, from);
    if (start < 0) return { ...plain, zh };
    // El espacio entre dos sílabas en tinta también lo es: no se parte el trozo.
    if (start > from) pinyin.push({ text: mine.zhPinyin.slice(from, start), ink: i > 0 && inks[i - 1] && inks[i] });
    pinyin.push({ text: s, ink: inks[i] });
    from = start + s.length;
  }
  return { zh, pinyin: join([...pinyin, { text: mine.zhPinyin.slice(from), ink: false }]) };
}

/** Las acepciones de un significado, sin aclaraciones entre paréntesis. */
const sensesOf = (meaning: string) => meaning.replace(/\([^)]*\)/g, "").split(/[;；,]/).map((s) => s.trim()).filter((s) => s.length > 1);

/** ¿Se lee esa acepción en la traducción? En las muy cortas la tilde cambia la palabra: «qué» no es «que», ni «té» «te». */
function reads(es: string, sense: string): boolean {
  const span = findMeaning(es, sense);
  return !!span && (sense.length > 3 || es.slice(span.start, span.end).toLowerCase() === sense.toLowerCase());
}

/**
 * La palabra que decide: está en la que sonó y no en la elegida, y lo que significa se lee en su traducción y no en la
 * otra. Así nunca se dice una acepción que no toca (花 es «flor» o «gastar» según la frase). `candidates`, por orden de
 * preferencia. null si ninguna cumple.
 */
export function keyWord(candidates: readonly string[], card: { es: string }, chosen: { es: string; tiles: readonly string[] }, meaningOf: (hanzi: string) => string | undefined): KeyWord | null {
  for (const hanzi of candidates) {
    if (chosen.tiles.includes(hanzi)) continue;
    const meaning = sensesOf(meaningOf(hanzi) ?? "").find((s) => reads(card.es, s) && !findMeaning(chosen.es, s));
    if (meaning) return { hanzi, meaning };
  }
  return null;
}
