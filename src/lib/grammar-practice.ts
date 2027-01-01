import data from "../../contenido/gramatica-hsk1-piloto.json" with { type: "json" };
import { shuffled } from "./pairing.ts";
import type { GrammarPrompt } from "./grammar-check.ts";

// Ejercicio «Gramática»: armar una frase con un punto de gramática de HSK 1.
// Sale del mismo material que /lab/gramatica (consigna, respuestas modelo y
// errores típicos). No parte de palabras del alumno ni toca su repaso: es
// práctica libre. Lógica pura.

export type GrammarPoint = {
  id: string;
  /** Nivel HSK; sin él, 1. */
  level?: number;
  point: string;
  title: string;
  pattern: string;
  explanation: string;
  example: { zh: string; es: string };
  prompts: GrammarPrompt[];
};

/** Una consigna con el punto del que sale. */
export type GrammarItem = { point: Pick<GrammarPoint, "id" | "level" | "title" | "pattern" | "explanation" | "example">; prompt: GrammarPrompt };

const POINTS = data.points as GrammarPoint[];

/** Todas las consignas del material, punto por punto. */
export const flattenPoints = (points: readonly GrammarPoint[]): GrammarItem[] =>
  points.flatMap(({ prompts, ...point }) => prompts.map((prompt) => ({ point, prompt })));

/** Todas las consignas del temario, punto por punto. */
export const allGrammarItems = (): GrammarItem[] => flattenPoints(POINTS);

/** Cuántas consignas hay en total. */
export const GRAMMAR_TOTAL = flattenPoints(POINTS).length;

/**
 * Una sesión de `n` consignas mezcladas (como máximo las que hay). Se evita
 * que dos seguidas sean del mismo punto cuando se puede.
 */
export function buildSession(n: number, rng: () => number, points: readonly GrammarPoint[] = POINTS): GrammarItem[] {
  const pool = shuffled(flattenPoints(points), rng).slice(0, Math.max(0, n));
  // Por punto; en cada paso sale del punto con más consignas pendientes que no sea el anterior (así no quedan seguidas al final).
  const groups = new Map<string, GrammarItem[]>();
  for (const it of pool) groups.set(it.point.id, [...(groups.get(it.point.id) ?? []), it]);
  const out: GrammarItem[] = [];
  while (out.length < pool.length) {
    const last = out[out.length - 1]?.point.id;
    const open = [...groups.entries()].filter(([, v]) => v.length > 0);
    const options = open.filter(([id]) => id !== last);
    const [id, list] = (options.length ? options : open).reduce((best, cur) => (cur[1].length > best[1].length ? cur : best));
    out.push(list.shift()!);
    groups.set(id, list);
  }
  return out;
}
