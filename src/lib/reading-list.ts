// Entrada de «Lee un texto corto» (BRIEF-LEE-TEXTOS.md, «Entrada por niveles»): la lista de textos, cuál sigue y el
// avance guardado. Sin React ni navegador.
import type { Reading } from "./reading";

export const READING_LEVELS = [1, 2, 3] as const;
export type ReadingLevel = (typeof READING_LEVELS)[number];

/** Lo que la lista necesita de un texto; el contenido solo viaja al abrirlo. */
export type ReadingCard = { id: string; level: number; title: string; titleEs: string; kind: string; chars: number };
/** Un texto propuesto, todavía sin escribir (contenido/lecturas/plan.json). */
export type PlannedReading = { level: number; title: string; titleEs: string };

export const toCard = ({ id, level, title, titleEs, kind, lines }: Reading): ReadingCard => ({
  id, level, title, titleEs, kind,
  chars: lines.flatMap((l) => l.pieces).join("").match(/\p{Script=Han}/gu)?.length ?? 0,
});

export const readingHref = (id: string) => `/lab/lee-un-texto?texto=${id}`;

/** «Relato · corto · 63 caracteres» */
export const cardMeta = ({ kind, chars }: ReadingCard) => `${kind} · ${chars < 80 ? "corto" : chars < 150 ? "medio" : "largo"} · ${chars} caracteres`;

/** Último resultado de cada texto: [aciertos, preguntas]. */
export type ReadingProgress = Readonly<Record<string, readonly [number, number]>>;
export type SavedReadings = { level: ReadingLevel; progress: ReadingProgress };
export const EMPTY_READINGS: SavedReadings = { level: 1, progress: {} };

/** Lo guardado en el navegador. Lo que no se entienda se ignora, pieza por pieza. */
export function parseReadings(raw: string | null): SavedReadings {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "null");
  } catch {
    return EMPTY_READINGS;
  }
  if (!data || typeof data !== "object") return EMPTY_READINGS;
  const { level, progress } = data as Record<string, unknown>;
  const valid = Object.entries(progress && typeof progress === "object" ? progress : {}).filter(
    ([, r]) => Array.isArray(r) && r.length === 2 && r.every(Number.isInteger) && r[0] >= 0 && r[1] > 0 && r[0] <= r[1],
  );
  return { level: READING_LEVELS.find((l) => l === level) ?? EMPTY_READINGS.level, progress: Object.fromEntries(valid) };
}

/**
 * El primer texto sin leer del nivel, en el orden del contenido; con el nivel completo, el primero sin leer de los
 * niveles que siguen. Si no queda ninguno, el del nivel que peor salió, para releerlo.
 */
export function nextReading(level: number, cards: readonly ReadingCard[], progress: ReadingProgress): { card: ReadingCard; review: boolean } {
  const unread = READING_LEVELS.filter((l) => l >= level).flatMap((l) => cards.filter((c) => c.level === l && !progress[c.id]));
  if (unread.length) return { card: unread[0], review: false };
  const score = (c: ReadingCard) => progress[c.id][0] / progress[c.id][1];
  return { card: cards.filter((c) => c.level === level).reduce((worst, c) => (score(c) < score(worst) ? c : worst)), review: true };
}
