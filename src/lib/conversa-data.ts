import "server-only";

import escenas from "../../contenido/conversa/escenas.json";
import level1 from "../../contenido/hsk3-level1.json";
import level2 from "../../contenido/hsk3-level2.json";
import level3 from "../../contenido/hsk3-level3.json";
import type { Scene } from "./conversa";

// Datos de «Conversa»: las escenas (contenido/conversa/escenas.json) y el nivel HSK de cada palabra, para
// comprobar que ella no hable por encima del alumno.

export const SCENES = escenas.escenas as Scene[];

export const sceneById = (id: unknown): Scene | undefined => (typeof id === "string" ? SCENES.find((s) => s.id === id) : undefined);

let known: Map<string, number> | null = null;
/** Hanzi → nivel HSK más bajo en que aparece. */
export function knownWords(): ReadonlyMap<string, number> {
  if (known) return known;
  known = new Map();
  for (const [level, list] of [[1, level1], [2, level2], [3, level3]] as const) for (const w of list.words) if (!known.has(w.hanzi)) known.set(w.hanzi, level);
  return known;
}
