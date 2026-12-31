import { cleanIntent } from "./free-correction.ts";

// «Pide tu clase» (BRIEF-PIDE-TU-CLASE.md): lo que comparten el navegador y el servidor. Los temas y las instrucciones
// de la IA, en class-topics.ts.

export const REQUEST_MAX = 200;

export type ClassChoice =
  /** `words`: las del tema que más le sirven, la mejor primero. `missing`: lo que pidió y no existe; se ofrece lo más cercano. */
  | { kind: "topic"; topic: number; words: string[]; missing: string | null; next: number | null }
  /** Quiere que decidan por él: su clase de hoy. */
  | { kind: "today" }
  /** Quiere entender de oído. */
  | { kind: "listening" }
  | { kind: "unclear" };

/** El pedido, limpio. null si está vacío, es muy largo o trae algo que parece un dato personal. */
export const cleanRequest = (input: string): string | null => cleanIntent(input, REQUEST_MAX) || null;

export type TopicWord = { senseId: string; hanzi: string; pinyin: string; meaning: string; /** Ya la vio. */ seen: boolean };
export type TopicCard = { id: number; level: 1 | 2 | 3; title: string; words: TopicWord[] };

/** Las palabras del tema con las que más le sirven delante; las demás, en su orden de estudio. */
export function usefulFirst<T extends { hanzi: string }>(words: readonly T[], useful: readonly string[]): T[] {
  const at = (w: T) => (useful.includes(w.hanzi) ? useful.indexOf(w.hanzi) : useful.length);
  return [...words].sort((a, b) => at(a) - at(b));
}

const GRAMMATICAL = /clasificador|partícula|sufijo|prefijo|indica|auxiliar|negación/i;

/** El primer significado de cada palabra, para nombrar de qué va el tema. Sale de los significados de Renshi, no de la IA. */
export function glosses(words: readonly Pick<TopicWord, "meaning">[], n: number): string[] {
  const short = words.filter((w) => !GRAMMATICAL.test(w.meaning)).map((w) => w.meaning.split(/[;,(]/)[0].trim());
  return [...new Set(short.filter((m) => m && m.length < 22))].slice(0, n);
}

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Busca en el título y en las palabras: español sin tildes, pinyin sin tonos o hanzi. */
export function searchTopics(topics: readonly TopicCard[], find: string): TopicCard[] {
  const q = plain(find.trim());
  if (!q) return [...topics];
  const solid = q.replace(/\s/g, "");
  return topics.filter((t) => plain(t.title).includes(q) || t.words.some((w) => w.hanzi.includes(q) || plain(w.pinyin).replace(/[\s’']/g, "").startsWith(solid) || plain(w.meaning).includes(q)));
}
