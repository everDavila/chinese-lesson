// Lógica pura de la vista «Aprende» del alumno (sin servidor ni React, para poder probarla).
// Solo ordena y mide lo que ya calculan `student-practice` y `student-progress`.

/** Cuántas colecciones se ven sin desplegar y cuántos niveles HSK. */
export const COLLECTIONS_SHOWN = 6;
export const LEVELS_SHOWN = 3;

type Counts = { total: number; mastered: number; inProgress: number };

/** Palabras estudiadas = dominadas + en progreso (nunca más que el total). */
export const studiedOf = ({ total, mastered, inProgress }: Counts) => Math.min(total, mastered + inProgress);

/** Porcentaje 0–100 de `n` sobre `total`; 0 si no hay total. */
export const percent = (n: number, total: number) => (total > 0 ? Math.min(100, Math.max(0, (n / total) * 100)) : 0);

export type CollectionState = "new" | "started" | "done";
export function collectionState({ total, mastered, inProgress }: Counts): CollectionState {
  if (total > 0 && mastered >= total) return "done";
  return mastered + inProgress > 0 ? "started" : "new";
}

const RANK: Record<CollectionState, number> = { started: 0, new: 1, done: 2 };

/** Primero las empezadas, luego las nuevas y al final las completas; dentro de cada grupo, por título. */
export function orderCollections<T extends { title: string; words: number; mastered: number; inProgress: number }>(themes: readonly T[]): T[] {
  const state = (x: T) => RANK[collectionState({ total: x.words, mastered: x.mastered, inProgress: x.inProgress })];
  return themes.toSorted((a, b) => state(a) - state(b) || a.title.localeCompare(b.title));
}
