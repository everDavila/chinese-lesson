import hsk1 from "../../contenido/gramatica/hsk-1.json" with { type: "json" };
import { shuffled } from "./pairing.ts";

// Gramática por niveles (BRIEF-GRAMATICA-NIVELES.md, tanda 3): tipos Ordena, Elige y Al revés
// sobre contenido/gramatica/hsk-1.json. Lógica pura: tipos, armado de la tanda y corrección.
// Traza tiene su propio piloto (/lab/gramatica-trazo). Solo HSK 1 por ahora.

type Base = { id: string; status: "draft" | "reviewed"; pieces: string[]; pinyin: string[]; end: string; es: string; why: string };
export type OrdenaItem = Base & { type: "ordena"; answers: string[][] };
export type EligeItem = Base & { type: "elige"; gap: number; wrong: { piece: string; pinyin: string; why: string } };
export type AlRevesItem = Base & { type: "al-reves"; options: { es: string; ok?: boolean; why?: string }[] };
type TrazaItem = Base & { type: "traza"; gap: number; hint: string };
export type GrammarItem = OrdenaItem | EligeItem | AlRevesItem;
export type GrammarType = GrammarItem["type"];
export type GrammarPoint = { id: string; title: string; explanation: string };
/** Un ejercicio de la tanda, con su punto de gramática. */
export type Question = { item: GrammarItem; point: GrammarPoint };

export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];
/** Niveles con contenido (aunque sea en borrador). */
export const AVAILABLE_LEVELS: readonly Level[] = [1];
export const TYPES: readonly GrammarType[] = ["ordena", "elige", "al-reves"];
export const TYPE_LABEL: Record<GrammarType, string> = { ordena: "Ordena", elige: "Elige", "al-reves": "Al revés" };

type RawPoint = GrammarPoint & { items: (GrammarItem | TrazaItem)[] };
const RAW: Record<Level, RawPoint[]> = { 1: (hsk1 as { points: RawPoint[] }).points, 2: [], 3: [] };

export function pointsOf(level: Level): GrammarPoint[] {
  return RAW[level].map(({ id, title, explanation }) => ({ id, title, explanation }));
}

/** Ejercicios de un nivel (sin Traza). `reviewedOnly` para lo que llega al alumno; en /lab va todo. */
export function questionsOf(level: Level, { point, reviewedOnly = false }: { point?: string; reviewedOnly?: boolean } = {}): Question[] {
  return RAW[level].flatMap((p) =>
    point && p.id !== point
      ? []
      : p.items
          .filter((i): i is GrammarItem => i.type !== "traza" && (!reviewedOnly || i.status === "reviewed"))
          .map((item) => ({ item, point: { id: p.id, title: p.title, explanation: p.explanation } })),
  );
}

/**
 * Tanda de `n` ejercicios al azar. Con todos los puntos, evita el mismo punto dos veces
 * seguidas; con un solo punto, evita el mismo tipo dos veces seguidas cuando se puede.
 */
export function buildSession(pool: readonly Question[], n: number, rng: () => number): Question[] {
  const picked = shuffled(pool, rng).slice(0, n);
  const same = (a: Question, b: Question) => (new Set(pool.map((q) => q.point.id)).size > 1 ? a.point.id === b.point.id : a.item.type === b.item.type);
  const out: Question[] = [];
  const rest = [...picked];
  while (rest.length) {
    const prev = out[out.length - 1];
    const k = prev ? rest.findIndex((q) => !same(q, prev)) : 0;
    out.push(rest.splice(k === -1 ? 0 : k, 1)[0]);
  }
  return out;
}

/** La frase en chino, con el signo final. */
export const sentenceOf = (item: GrammarItem) => item.pieces.join("") + item.end;
/** El pinyin de la frase, con la coma pegada a la palabra anterior. */
export const pinyinOf = (pinyin: readonly string[]) => pinyin.join(" ").replace(/ ,/g, ",");

export type OrdenaCheck = {
  ok: boolean;
  /** El orden válido más parecido al del alumno (el que se muestra en «Era así»). */
  answer: string[];
  /** Por posición del alumno: si esa pieza está donde va en `answer`. */
  fits: boolean[];
};

/** Corrige Ordena: vale cualquiera de los órdenes aceptados. */
export function checkOrdena(placed: readonly string[], answers: readonly (readonly string[])[]): OrdenaCheck {
  const score = (a: readonly string[]) => a.filter((p, i) => placed[i] === p).length;
  const exact = answers.find((a) => a.length === placed.length && a.every((p, i) => placed[i] === p));
  const answer = [...(exact ?? answers.reduce((best, a) => (score(a) > score(best) ? a : best), answers[0]))];
  return { ok: !!exact, answer, fits: placed.map((p, i) => answer[i] === p) };
}

/** Las dos opciones de Elige (la buena y la mala), en orden al azar. */
export function eligeOptions(item: EligeItem, rng: () => number): { piece: string; pinyin: string; ok: boolean }[] {
  return shuffled(
    [
      { piece: item.pieces[item.gap], pinyin: item.pinyin[item.gap], ok: true },
      { piece: item.wrong.piece, pinyin: item.wrong.pinyin, ok: false },
    ],
    rng,
  );
}
