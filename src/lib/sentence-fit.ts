import type { Lesson, Sentence } from "./lesson-types.ts";
import { segment } from "./order.ts";

// Qué frase de una palabra sale en Practicar: la que mejor encaja con lo que el alumno está
// aprendiendo. Antes salía siempre la primera, sin mirar el resto de la tanda. Lógica pura.

/** Palabras que salen en casi cualquier frase: compartirlas no conecta nada. */
export const COMMON_WORDS = new Set("的 了 吗 吧 呢 啊 也 就 才 都 很 太 真 着 过 得 地 个 这 那 我 你 您 他 她 它 我们 你们 他们 她们 在 是 会 要 想 能 可以 有 和 跟 把 被 给 一 不 没 去 来 说 看 人 好".split(" "));
const MAX_WORD = 4;
const isHan = (c: string) => /\p{Script=Han}/u.test(c);

/** La más larga que se conozca en cada punto; lo que no se conoce, carácter a carácter. */
function greedy(zh: string, known: ReadonlySet<string>): string[] {
  const chars = [...zh];
  const out: string[] = [];
  for (let i = 0; i < chars.length; ) {
    let n = Math.min(MAX_WORD, chars.length - i);
    while (n > 1 && !known.has(chars.slice(i, i + n).join(""))) n--;
    if (isHan(chars[i])) out.push(chars.slice(i, i + n).join(""));
    i += n;
  }
  return out;
}

/**
 * Las palabras de la frase, cortadas por su pinyin. Una compuesta que no se conoce pero está hecha de
 * conocidas (读书 = 读 + 书) cuenta como sus partes; si falta una (日本 sin 日), es una palabra desconocida.
 */
function wordsOf({ zh, pinyin }: Pick<Sentence, "zh" | "pinyin">, known: ReadonlySet<string>): string[] {
  const cut = segment(zh, pinyin, known);
  // Con erhua (这儿 zhèr) el pinyin no deja cortar.
  if (!cut) return greedy(zh, known);
  return cut.tiles.flatMap(({ zh: tile }) => {
    if (known.has(tile)) return [tile];
    const parts = greedy(tile, known);
    return parts.every((p) => known.has(p)) ? parts : [tile];
  });
}

const newWords = (words: readonly string[], batch: ReadonlySet<string>, seen: ReadonlySet<string>) => words.filter((w) => !batch.has(w) && !seen.has(w)).length;
const otherWords = (sentence: Pick<Sentence, "zh" | "pinyin">, own: string, batch: ReadonlySet<string>, seen: ReadonlySet<string>) =>
  [...new Set(wordsOf(sentence, new Set([...batch, ...seen, own])))].filter((w) => w !== own);

/**
 * Cuánto encaja una frase de `own`: suma por cada otra palabra de la tanda (hasta dos) y por tener
 * alguna ya vista; resta por cada palabra que el alumno no conoce.
 */
export function sentenceFit(sentence: Pick<Sentence, "zh" | "pinyin">, own: string, batch: ReadonlySet<string>, seen: ReadonlySet<string>): number {
  const words = otherWords(sentence, own, batch, seen);
  const linked = words.filter((w) => batch.has(w) && !COMMON_WORDS.has(w)).length;
  const reused = words.some((w) => seen.has(w) && !batch.has(w) && !COMMON_WORDS.has(w));
  return 2 * Math.min(linked, 2) + Number(reused) - newWords(words, batch, seen);
}

/** Lo que pierde una frase que ya salió con otra palabra de la tanda: repetir la pregunta no es conectar. Es el máximo que puede sumar. */
const REPEATED = 5;

/** La lección con las frases de cada palabra ordenadas por cuánto encajan. La maestra (la marca el admin) sigue primera. */
export function fitSentences(lesson: Lesson, seen: ReadonlySet<string>): Lesson {
  const batch = new Set(lesson.items.map((it) => it.word.hanzi));
  const used = new Set<string>();
  const ordered = (sentences: readonly Sentence[], own: string) => {
    const out = sentences
      .map((s) => ({ ...s, fit: sentenceFit(s, own, batch, seen) - (used.has(s.zh) ? REPEATED : 0), unseen: newWords(otherWords(s, own, batch, seen), batch, seen) }))
      .sort((a, b) => Number(b.master ?? false) - Number(a.master ?? false) || b.fit - a.fit);
    if (out[0]) used.add(out[0].zh);
    return out;
  };
  return {
    ...lesson,
    items: lesson.items.map((it) => ({
      ...it,
      word: { ...it.word, senses: it.word.senses.map((sense, i) => (i === it.senseIndex ? { ...sense, sentences: ordered(sense.sentences, it.word.hanzi) } : sense)) },
    })),
  };
}
