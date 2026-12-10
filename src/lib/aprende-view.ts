// Lógica pura de la vista «Aprende» del alumno (sin servidor ni React, para poder probarla).
// Solo ordena y mide lo que ya calculan `student-practice` y `student-progress`.

/** Cuántas colecciones se ven sin desplegar y cuántos niveles HSK. */
export const COLLECTIONS_SHOWN = 4;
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

// ── Portada: las colecciones destacadas ─────────────────────────────────────────────────
type Featurable = { id: string; title: string; words: number; mastered: number; inProgress: number; lastAt: string | null };

/** Tope de colecciones empezadas en la portada, para que siempre haya algo nuevo que explorar. */
const STARTED_MAX = 4;

/**
 * Las `n` de la portada: primero las empezadas (la más reciente antes, hasta 4); luego las
 * nuevas repartidas entre familias (una de cada, por turnos) en lugar de por orden alfabético;
 * y si faltan, el resto de empezadas y al final las completas. Sin puntuaciones ni recomendador.
 */
export function selectFeatured<T extends Featurable>(themes: readonly T[], n: number, familyOf: (title: string) => string, familyOrder: readonly string[]): T[] {
  const state = (x: T) => collectionState({ total: x.words, mastered: x.mastered, inProgress: x.inProgress });
  const byTitle = (a: T, b: T) => a.title.localeCompare(b.title);
  const started = themes.filter((x) => state(x) === "started").toSorted((a, b) => (b.lastAt ?? "").localeCompare(a.lastAt ?? "") || byTitle(a, b));
  const fresh = themes.filter((x) => state(x) === "new").toSorted(byTitle);
  const done = themes.filter((x) => state(x) === "done").toSorted(byTitle);
  const queues = familyOrder.map((f) => fresh.filter((x) => familyOf(x.title) === f)).filter((q) => q.length > 0);
  const known = new Set(familyOrder);
  const loose = fresh.filter((x) => !known.has(familyOf(x.title)));
  if (loose.length > 0) queues.push(loose);
  const rotated: T[] = [];
  for (let i = 0; queues.some((q) => i < q.length); i++) for (const q of queues) if (i < q.length) rotated.push(q[i]);
  return [...started.slice(0, STARTED_MAX), ...rotated, ...started.slice(STARTED_MAX), ...done].slice(0, n);
}

// ── Explorador de colecciones: filtro de progreso y buscador ────────────────────────────
export const COLLECTION_FILTERS = ["all", "started", "new", "done"] as const;
export type CollectionFilter = (typeof COLLECTION_FILTERS)[number];
export const parseCollectionFilter = (v: string | undefined): CollectionFilter => COLLECTION_FILTERS.find((f) => f === v) ?? "all";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Filtra por estado de progreso y por texto (sin acentos ni mayúsculas, en cualquier parte del título). */
export function filterCollections<T extends { title: string; words: number; mastered: number; inProgress: number }>(themes: readonly T[], filter: CollectionFilter, query: string): T[] {
  const q = fold(query);
  return themes.filter((x) => {
    if (filter !== "all" && collectionState({ total: x.words, mastered: x.mastered, inProgress: x.inProgress }) !== filter) return false;
    return q === "" || fold(x.title).includes(q);
  });
}
