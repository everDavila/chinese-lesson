import extra from "../../contenido/gramatica/escribir-hsk2-3.json" with { type: "json" };
import { allGrammarItems, flattenPoints, type GrammarItem, type GrammarPoint } from "./grammar-practice.ts";

// Frases para escribir en /lab/gramatica: las 24 de HSK 1, que también están en Practicar, y 54 de HSK 2 y 3
// en borrador (BRIEF-ESCRIBIR-HSK2-3.md). Van aparte de grammar-practice.ts para que Practicar no cambie.

export const WRITE_LEVELS = [1, 2, 3] as const;
export type WriteLevel = (typeof WRITE_LEVELS)[number];

const EXTRA = extra.points as (GrammarPoint & { level: WriteLevel })[];

export const writeItemsOf = (level: WriteLevel): GrammarItem[] => (level === 1 ? allGrammarItems() : flattenPoints(EXTRA.filter((p) => p.level === level)));

/** Todas, por su id: con esto el servidor busca la consigna (nunca usa la que mande el navegador). */
export const writeItemsById = (): ReadonlyMap<string, GrammarItem> =>
  new Map(WRITE_LEVELS.flatMap(writeItemsOf).flatMap((it) => (it.prompt.id ? [[it.prompt.id, it] as const] : [])));
