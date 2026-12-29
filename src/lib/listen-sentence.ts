import { shuffled } from "./pairing.ts";
import { byFit, type SentenceEntry } from "./practice-sentences.ts";
import { keyWord, type KeyWord } from "./sentence-compare.ts";
import { saySame } from "./sentence-twins.ts";

// Ejercicio «Escucha la frase»: suena una frase y se elige qué significa entre tres traducciones.
// Las falsas son traducciones de otras frases del temario que comparten una palabra poco común con
// la que suena: no basta con pescar una palabra suelta. Lógica pura.

export type SentenceOption = { zh: string; zhPinyin: string; es: string; tiles: string[]; /** En las falsas: la palabra que la distingue de la que suena, si hay una clara. */ key?: KeyWord };
export type SentenceQuestion = { card: SentenceEntry; /** Barajadas; incluyen la respuesta. */ options: SentenceOption[] };

export const OPTION_COUNT = 3;
/** Con menos piezas la frase es casi una palabra suelta, que ya se practica en «Escuchar». */
export const MIN_TILES = 4;
/** Una palabra en más de esta parte de las frases no cuenta como «compartida» (我, 是, 很…). */
const COMMON = 0.02;
/** Diferencia de largo tolerada entre traducciones, para que la buena no se delate por larga. */
const MAX_LENGTH_GAP = 22;
/** Traducciones con más de esta parte de palabras en común podrían valer las dos. */
const TOO_ALIKE = 0.6;

// Lo que puede cambiar sin que cambie lo que se entiende (他七点起床 / 她七点起床): no distingue dos frases.
const LIGHT = new Set("的 了 吗 吧 呢 啊 也 就 才 都 很 太 真 着 过 得 地 个 这 那 这个 那个 我 你 您 他 她 它 我们 你们 他们 她们 在 正在 是 会 要 想 能 可以 有 和 跟 把 被 给 一 一个".split(" "));
const heavy = (e: SentenceEntry) => e.tiles.filter((t) => !LIGHT.has(t));

const wordsOf = (es: string) => new Set(es.toLowerCase().match(/[\p{L}\d]+/gu) ?? []);
export function likeness(a: string, b: string): number {
  const x = wordsOf(a);
  const y = wordsOf(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.max(1, x.size + y.size - shared);
}

const isQuestion = (e: SentenceEntry) => /[?？]/.test(e.zh);

/** ¿Se distinguen sin duda? Cada una dice algo de peso que la otra no, sus traducciones no se parecen demasiado y no están en la lista de las que dicen lo mismo. */
export function distinct(a: SentenceEntry, b: SentenceEntry): boolean {
  const x = heavy(a);
  const y = heavy(b);
  return x.some((t) => !y.includes(t)) && y.some((t) => !x.includes(t)) && likeness(a.es, b.es) < TOO_ALIKE && !saySame(a.zh, b.zh);
}

/** Las frases que sirven de opción falsa, de la que más comparte a la que menos. */
export function lookalikes(card: SentenceEntry, pool: readonly SentenceEntry[], frequency: ReadonlyMap<string, number>): SentenceEntry[] {
  const limit = pool.length * COMMON;
  const weight = (t: string) => Math.log(pool.length / (frequency.get(t) ?? 1));
  return pool
    .flatMap((e) => {
      if (e.zh === card.zh || e.level > card.level || isQuestion(e) !== isQuestion(card) || Math.abs(e.es.length - card.es.length) > MAX_LENGTH_GAP) return [];
      const shared = [...new Set(card.tiles)].filter((t) => e.tiles.includes(t));
      if (!shared.some((t) => (frequency.get(t) ?? 0) <= limit) || !distinct(card, e)) return [];
      return [{ e, score: shared.reduce((n, t) => n + weight(t), 0) }];
    })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
}

/** En cuántas frases sale cada palabra. */
export function frequencyOf(pool: readonly SentenceEntry[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of pool) for (const t of new Set(e.tiles)) out.set(t, (out.get(t) ?? 0) + 1);
  return out;
}

/** Las dos opciones falsas, la primera que valga de `candidates` y otra que se distinga también de ella. */
function pickWrong(candidates: Iterable<SentenceEntry>, differs: (a: SentenceEntry, b: SentenceEntry) => boolean): SentenceEntry[] | null {
  const wrong: SentenceEntry[] = [];
  for (const e of candidates) {
    if (wrong.every((w) => w.zh !== e.zh && differs(w, e))) wrong.push(e);
    if (wrong.length === OPTION_COUNT - 1) return wrong;
  }
  return null;
}

/** Lo que hace falta del catálogo para comparar: en cuántas frases sale cada palabra y qué significa. */
type Catalog = { frequency: ReadonlyMap<string, number>; meanings: ReadonlyMap<string, string> };
const catalogOf = (pool: readonly SentenceEntry[]): Catalog => ({ frequency: frequencyOf(pool), meanings: new Map(pool.map((e) => [e.hanzi, e.meaning])) });

function question(card: SentenceEntry, wrong: readonly SentenceEntry[], { frequency, meanings }: Catalog, rng: () => number): SentenceQuestion {
  // La palabra que se practica primero; después, de la menos común a la más común.
  const rank = (t: string) => (t === card.hanzi ? -1 : (frequency.get(t) ?? 0));
  const candidates = [...new Set(heavy(card))].sort((a, b) => rank(a) - rank(b));
  const meaningOf = (t: string) => (t === card.hanzi ? card.meaning : meanings.get(t));
  return {
    card,
    options: shuffled([card, ...wrong], rng).map(({ zh, zhPinyin, es, tiles }) => {
      const key = zh === card.zh ? null : keyWord(candidates, card, { es, tiles }, meaningOf);
      return { zh, zhPinyin, es, tiles, ...(key && { key }) };
    }),
  };
}

/** `n` preguntas de un nivel, cada una de una palabra y una frase distintas. Las falsas salen de ese nivel o de uno menor. */
export function buildQuestions(pool: readonly SentenceEntry[], level: number, n: number, rng: () => number): SentenceQuestion[] {
  const catalog = catalogOf(pool);
  const words = new Set<string>();
  const texts = new Set<string>();
  const out: SentenceQuestion[] = [];
  for (const card of shuffled(pool.filter((e) => e.level === level && e.tiles.length >= MIN_TILES), rng)) {
    if (out.length === n) break;
    if (words.has(card.hanzi) || texts.has(card.zh)) continue;
    const wrong = pickWrong(lookalikes(card, pool, catalog.frequency), distinct);
    if (!wrong) continue;
    words.add(card.hanzi);
    texts.add(card.zh);
    out.push(question(card, wrong, catalog, rng));
  }
  return out;
}

/**
 * Una pregunta por palabra de una práctica (`words`: las frases de cada una), en su orden. Si ninguna de sus
 * frases da para opciones parecidas, va la más larga con traducciones cualesquiera que no se confundan: más
 * fácil, pero la palabra no se queda sin practicar. Solo se omite la que no tiene frases.
 */
export function buildQuestionsFor(words: readonly (readonly SentenceEntry[])[], pool: readonly SentenceEntry[], rng: () => number): SentenceQuestion[] {
  const catalog = catalogOf(pool);
  const texts = new Set<string>();
  return words.flatMap((sentences) => {
    const fresh = shuffled(sentences.filter((e) => !texts.has(e.zh)), rng).sort(byFit);
    const pickFor = (): SentenceQuestion | null => {
      for (const card of fresh.filter((e) => e.tiles.length >= MIN_TILES)) {
        const wrong = pickWrong(lookalikes(card, pool, catalog.frequency), distinct);
        if (wrong) return question(card, wrong, catalog, rng);
      }
      const card = [...fresh].sort((a, b) => b.zh.length - a.zh.length)[0];
      if (!card) return null;
      const clear = (a: SentenceEntry, b: SentenceEntry) => likeness(a.es, b.es) < TOO_ALIKE / 2 && !saySame(a.zh, b.zh);
      const others = shuffled(pool.filter((e) => e.zh !== card.zh && isQuestion(e) === isQuestion(card) && Math.abs(e.es.length - card.es.length) <= MAX_LENGTH_GAP && clear(card, e)), rng);
      const wrong = pickWrong(others, clear);
      return wrong && question(card, wrong, catalog, rng);
    };
    const q = pickFor();
    if (q) texts.add(q.card.zh);
    return q ? [q] : [];
  });
}
