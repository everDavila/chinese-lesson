import type { Task, TaskWord } from "./free-correction.ts";
import { shuffled } from "./pairing.ts";
import type { SentenceEntry } from "./practice-sentences.ts";
import { COMMON_WORDS } from "./sentence-fit.ts";

// Qué dos palabras se piden en «Corregir mi chino». Tienen que poder ir en una frase: en HSK 1 salen de
// la misma tanda (contenido/tandas-hsk1.json, que junta palabras que combinan); en HSK 2 y 3, que aún
// no tienen tandas, de una frase del temario donde ya salen juntas. Lógica pura.

export type LevelWord = Omit<TaskWord, "senseId"> & { pos: string };

/** Piezas que no arman frase solas o que casi no dicen nada: sufijos, lugares de una sílaba, horas y monedas. */
const FRAGMENTS = new Set("里 下 上 前 后 外 边 们 第 些 元 块 日 月 天 分 点 号 岁 半 字 口 人 是 有 来 去 叫 会 能 要 请 喂 再见 谢谢 不客气 没关系 对不起 你好".split(" "));
const isThing = (w: LevelWord) => w.pos.startsWith("名");
const isPredicate = (w: LevelWord) => /^[动形]/.test(w.pos);

const usable = (w: LevelWord | undefined): w is LevelWord => !!w && !COMMON_WORDS.has(w.hanzi) && !FRAGMENTS.has(w.hanzi) && !!w.meaning && (isThing(w) || isPredicate(w));
/** Una cosa y lo que se hace con ella o cómo es: con eso sale una frase, no una lista. Ni una dentro de otra (学 y 学习). */
const pairs = (a: LevelWord, b: LevelWord) => !a.hanzi.includes(b.hanzi) && !b.hanzi.includes(a.hanzi) && ((isThing(a) && isPredicate(b)) || (isPredicate(a) && isThing(b)));
const word = ({ hanzi, pinyin, meaning }: LevelWord): TaskWord => ({ hanzi, pinyin, meaning });

/** Las parejas que ya salen juntas en alguna frase del temario. */
export function wordsTogether(entries: readonly Pick<SentenceEntry, "tiles">[]): (a: string, b: string) => boolean {
  const known = new Set(entries.flatMap((e) => e.tiles.flatMap((a) => e.tiles.map((b) => `${a}+${b}`))));
  return (a, b) => known.has(`${a}+${b}`);
}

/**
 * De HSK 1: tandas que el alumno ya empezó (o la primera). Dentro de cada una, primero lo ya visto y luego
 * las parejas que el temario junta.
 */
export function tasksFromBatches(batches: readonly (readonly string[])[], words: ReadonlyMap<string, LevelWord>, seen: ReadonlySet<string>, together: (a: string, b: string) => boolean, n: number, rng: () => number): Task[] {
  const started = batches.filter((b) => b.some((h) => seen.has(h) && !COMMON_WORDS.has(h)));
  // Una tanda da pocas parejas distintas: si no alcanza, sigue la siguiente.
  const order = started.length ? [...shuffled(started, rng), ...batches.filter((b) => !started.includes(b))] : batches;
  const used = new Set<string>();
  const out: Task[] = [];
  for (const batch of order) {
    const pool = batch.map((h) => words.get(h)).filter(usable);
    const score = ([a, b]: readonly LevelWord[]) => 2 * (Number(seen.has(a.hanzi)) + Number(seen.has(b.hanzi))) + Number(together(a.hanzi, b.hanzi));
    const candidates = shuffled(pool.flatMap((a, i) => pool.slice(i + 1).filter((b) => pairs(a, b)).map((b) => [a, b] as const)), rng).sort((x, y) => score(y) - score(x));
    for (const [a, b] of candidates) {
      if (out.length === n) return out;
      if (used.has(a.hanzi) || used.has(b.hanzi)) continue;
      used.add(a.hanzi).add(b.hanzi);
      out.push([word(a), word(b)]);
    }
  }
  return out;
}

/** De HSK 2 y 3: una palabra del nivel y otra que la acompaña en una frase del temario. */
export function tasksFromSentences(entries: readonly SentenceEntry[], level: number, words: ReadonlyMap<string, LevelWord>, seen: ReadonlySet<string>, n: number, rng: () => number): Task[] {
  const used = new Set<string>();
  const out: Task[] = [];
  const pool = shuffled(entries.filter((e) => e.level === level), rng).sort((a, b) => Number(seen.has(b.hanzi)) - Number(seen.has(a.hanzi)));
  for (const e of pool) {
    if (out.length === n) break;
    const a = words.get(e.hanzi);
    if (!usable(a) || used.has(a.hanzi)) continue;
    const b = shuffled(e.tiles, rng).map((t) => words.get(t)).find((x): x is LevelWord => usable(x) && !used.has(x.hanzi) && pairs(a, x));
    if (!b) continue;
    used.add(a.hanzi).add(b.hanzi);
    out.push([word(a), word(b)]);
  }
  return out;
}
