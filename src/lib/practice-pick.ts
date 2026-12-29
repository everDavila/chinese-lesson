// Qué palabras de una fuente (nivel HSK o tema) entran en una práctica de N.
// Función pura: primero lo que toca repasar (vencidas, las más atrasadas
// primero), luego las nuevas en el orden de la fuente. Lo ya programado para
// más adelante y lo descartado no entra.
export type PickState = { stage: string; dueAt: string | null; /** Última vez que se tocó la palabra (ISO); solo lo usa «Continuar». */ updatedAt?: string | null };

/** `reviewOnly`: sin palabras nuevas, solo lo vencido («pausar nuevas»). */
export function pickForPractice(candidates: string[], states: Map<string, PickState>, n: number, now: Date, reviewOnly = false): string[] {
  const nowIso = now.toISOString();
  const overdue: { id: string; dueAt: string }[] = [];
  const fresh: string[] = [];
  const seen = new Set<string>();
  for (const id of candidates) {
    if (seen.has(id)) continue;
    seen.add(id);
    const s = states.get(id);
    if (!s) fresh.push(id);
    else if (s.stage !== "dismissed" && s.dueAt && s.dueAt <= nowIso) overdue.push({ id, dueAt: s.dueAt });
  }
  overdue.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  return [...overdue.map((o) => o.id), ...(reviewOnly ? [] : fresh)].slice(0, n);
}

/** Solo palabras nuevas (sin estado todavía), en el orden de la fuente: lo que el ejercicio «Estudiar» enseña. */
export function pickNew(candidates: string[], states: Map<string, PickState>, n: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of candidates) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (!states.has(id)) out.push(id);
    if (out.length >= n) break;
  }
  return out;
}

/** Solo lo ya visto y aún no dominado: primero lo que vence antes. Es lo que se lleva a las tarjetas para dominarlo. */
export function pickSeen(candidates: string[], states: Map<string, PickState>, n: number): string[] {
  const due = (id: string) => states.get(id)?.dueAt ?? "";
  return [...new Set(candidates)]
    .filter((id) => ["seen", "fragile"].includes(states.get(id)?.stage ?? ""))
    .sort((a, b) => due(a).localeCompare(due(b)))
    .slice(0, n);
}

/** Cuánto lleva el alumno de una fuente. `total` no cuenta lo descartado; `seen` incluye lo dominado; `due` es lo que toca repasar ya (solo en los bloques). */
export type SourceProgress = { total: number; seen: number; mastered: number; due?: number };

export function progressOf(ids: string[], states: Map<string, PickState>, now: Date): SourceProgress {
  const nowIso = now.toISOString();
  const out = { total: 0, seen: 0, mastered: 0, due: 0 };
  for (const id of new Set(ids)) {
    const s = states.get(id);
    if (s?.stage === "dismissed") continue;
    out.total++;
    if (!s) continue;
    out.seen++;
    if (s.stage === "mastered") out.mastered++;
    if (s.dueAt && s.dueAt <= nowIso) out.due++;
  }
  return out;
}

/** «Sigue aquí»: el primer bloque con palabras por repasar o sin ver. undefined si todos están al día. */
export const nextBlock = <T extends { value: string }>(blocks: readonly T[], progress: Readonly<Record<string, SourceProgress>>): T | undefined =>
  blocks.find((b) => {
    const p = progress[b.value];
    return !p || p.seen < p.total || (p.due ?? 0) > 0;
  });

const SENSE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Enlace que repasa con tarjetas justo esas palabras; null si no hay ninguna real (los ids `n…` son de ejemplo). */
export function cardsForWordsHref(ids: readonly string[]): string | null {
  const real = parseWordIds(ids.join(","));
  return real.length ? `/estudiante?repaso=estas&palabras=${real.join(",")}&ejercicio=tarjeta` : null;
}

/** Los sentidos de `?palabras=`: sin repetir, solo ids válidos y hasta el máximo de una práctica. */
export const parseWordIds = (value: string | undefined): string[] => [...new Set((value ?? "").split(",").filter((id) => SENSE_ID.test(id)))].slice(0, 60);

export const PRACTICE_AMOUNTS = [10, 20, 40] as const;
export const DEFAULT_AMOUNT = 20;

export type PracticeSource = { kind: "hsk"; level: number } | { kind: "theme"; id: string } | { kind: "frequency"; id: string } | { kind: "radicals"; id: string };

/** La colección de palabras de alta frecuencia del sistema: va en su propia pestaña, no entre los temas. */
export const isFrequencyCollection = (title: string) => /^Alta frecuencia/i.test(title);

/** La colección de radicales del sistema: también tiene su propia pestaña. */
export const isRadicalCollection = (title: string) => /^Radicales/i.test(title);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** «hsk-3», «tema-<uuid>» o «frecuencia-<uuid de lección>» o «radicales-<uuid de lección>» → fuente; null si no es válida. */
export function parseSource(value: string | undefined): PracticeSource | null {
  if (!value) return null;
  const hsk = /^hsk-([1-7])$/.exec(value);
  if (hsk) return { kind: "hsk", level: Number(hsk[1]) };
  const frequency = /^frecuencia-(.+)$/.exec(value);
  if (frequency && UUID.test(frequency[1])) return { kind: "frequency", id: frequency[1] };
  const radicals = /^radicales-(.+)$/.exec(value);
  if (radicals && UUID.test(radicals[1])) return { kind: "radicals", id: radicals[1] };
  const theme = /^tema-(.+)$/.exec(value);
  if (theme && UUID.test(theme[1])) return { kind: "theme", id: theme[1] };
  return null;
}

/** Cantidad de palabras: un entero entre 5 y 60 (los botones ofrecen 10/20/40; «por tiempo» calcula otros). */
export function parseAmount(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= MIN_AMOUNT && n <= MAX_AMOUNT ? n : DEFAULT_AMOUNT;
}

export const MIN_AMOUNT = 5;
export const MAX_AMOUNT = 60;
export const PRACTICE_MINUTES = [5, 10, 15] as const;

/** Segundos estimados por palabra: una estimación, no una medición del alumno. */
const SECONDS_PER_WORD = { estudiar: 40, tarjeta: 20, escribir: 45, emparejar: 12, tonos: 15, escuchar: 15, completar: 20, elegir: 10, pinyin: 20, sonidos: 12, ordenar: 25, gramatica: 45, frases: 20, teclear: 25, /** Por conversación. */ responde: 60 } as const;

/** Minutos estimados (mínimo 1) de practicar `words` palabras con un ejercicio. */
export function minutesForWords(words: number, exercise: keyof typeof SECONDS_PER_WORD): number {
  return Math.max(1, Math.round((words * SECONDS_PER_WORD[exercise]) / 60));
}

/** Cuántas palabras caben en `minutes` minutos de un ejercicio, dentro de los límites. */
export function wordsForMinutes(minutes: number, exercise: keyof typeof SECONDS_PER_WORD): number {
  return Math.min(MAX_AMOUNT, Math.max(MIN_AMOUNT, Math.round((minutes * 60) / SECONDS_PER_WORD[exercise])));
}

export type ThemeGroup = "situations" | "topics" | "wordTypes" | "functions" | "other";

/**
 * Agrupa una plantilla del sistema por su nota de origen (aún no hay una
 * columna de tipo). null: las plantillas del temario oficial por nivel, que
 * duplican los niveles HSK y no van entre los temas.
 */
export function themeGroup(sourceNote: string | null): ThemeGroup | null {
  const note = sourceNote ?? "";
  if (/^Temario oficial/i.test(note)) return null;
  if (/por contexto/i.test(note)) return "situations";
  if (/por funci[oó]n/i.test(note)) return "functions";
  if (/por tema/i.test(note)) return "topics";
  if (/categor[ií]a|Lista manual sobre el temario/i.test(note)) return "wordTypes";
  return "other";
}

/** «estudiar» (la ficha de una palabra nueva), «tarjeta» (repasar), «escribir» o «emparejar» (unir palabra y significado) «tonos» (oír y elegir el tono) o «escuchar» (oír y elegir el hanzi) , «completar» (elegir la palabra que falta en una frase) o «elegir» (multi opción: palabra y significado). */
export type Exercise = "study" | "card" | "write" | "pair" | "tones" | "listen" | "fill" | "choose" | "pinyin" | "sounds" | "order" | "grammar" | "sentences" | "type" | "reply";

/** Los ejercicios con el nombre que llevan en la URL y en el selector. */
export const EXERCISE_IDS = ["estudiar", "tarjeta", "escribir", "emparejar", "tonos", "escuchar", "completar", "elegir", "pinyin", "sonidos", "ordenar", "gramatica", "frases", "teclear", "responde"] as const;
export type ExerciseId = (typeof EXERCISE_IDS)[number];

/** El ejercicio pedido en la URL, o undefined si no es uno de la lista (el selector arranca en «estudiar»). */
export const parseExerciseId = (value: string | undefined): ExerciseId | undefined => EXERCISE_IDS.find((id) => id === value);

/** «estudiar», «escribir» y «emparejar» como su nombre; cualquier otra cosa es «tarjeta» (repasar), el valor de los enlaces anteriores. */
export function parseExercise(value: string | undefined): Exercise {
  if (value === "estudiar") return "study";
  if (value === "emparejar") return "pair";
  if (value === "tonos") return "tones";
  if (value === "escuchar") return "listen";
  if (value === "completar") return "fill";
  if (value === "elegir") return "choose";
  if (value === "pinyin") return "pinyin";
  if (value === "sonidos") return "sounds";
  if (value === "ordenar") return "order";
  if (value === "gramatica") return "grammar";
  if (value === "frases") return "sentences";
  if (value === "teclear") return "type";
  if (value === "responde") return "reply";
  return value === "escribir" ? "write" : "card";
}

/** Habilidad que entrena cada ejercicio: estudiar, repasar, emparejar, tonos y escuchar reconocen; escribir escribe. */
export const skillOf = (exercise: Exercise) => (exercise === "write" ? "write" : "recognize") as "recognize" | "write";


/** Enlace que abre «Estudiar» con 20 palabras nuevas de un tema. */
export const startThemeHref = (id: string) => `/estudiante?fuente=tema-${encodeURIComponent(id)}&n=20&ejercicio=estudiar`;

/**
 * El tema por el que seguir: el que ya empezó y no terminó, con actividad más
 * reciente. null si no hay ninguno (nada empezado, o todo completo).
 */
export function continueTheme<T extends { words: number; mastered: number; inProgress: number; lastAt: string | null }>(themes: readonly T[]): T | null {
  let best: T | null = null;
  for (const t of themes) {
    if (t.mastered + t.inProgress === 0 || t.mastered >= t.words || !t.lastAt) continue;
    if (!best || (t.lastAt as string) > (best.lastAt as string)) best = t;
  }
  return best;
}

export type Difficulty = "basic" | "intermediate" | "advanced";

/** Dificultad de un tema por el nivel HSK 3.0 medio de sus palabras (1 a 9). null si ninguna tiene nivel. */
export function difficultyOf(avgLevel: number | null | undefined): Difficulty | null {
  if (avgLevel === null || avgLevel === undefined || !Number.isFinite(avgLevel)) return null;
  if (avgLevel <= 2.5) return "basic";
  return avgLevel <= 4.5 ? "intermediate" : "advanced";
}
