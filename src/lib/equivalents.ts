import data from "../../contenido/equivalencias.json" with { type: "json" };
import type { Mark } from "./sentence-highlight.ts";

// Qué parte de cada traducción equivale a la palabra, donde la regla de sentence-highlight.ts no la
// encuentra o se equivoca: [español, inglés]; «» es «no pintes nada» y null, «decide la regla».

const MARKS = data as unknown as Record<string, Record<string, [string | null, string | null]>>;

export function markOf(hanzi: string, zh: string): Mark | undefined {
  const found = MARKS[hanzi]?.[zh];
  if (!found) return undefined;
  const [es, en] = found;
  return { ...(es !== null && { es }), ...(en !== null && { en }) };
}
