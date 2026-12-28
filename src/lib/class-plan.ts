import type { Task } from "./free-correction.ts";
import type { Question } from "./grammar-levels.ts";
import type { Batch } from "./study-order.ts";

// «Clase de hoy» (BRIEF-CLASE-DE-HOY.md, pieza 2): qué toca hoy y por qué. Lo deciden estas reglas, sin IA.
// Funciones puras: class-data.ts trae los datos del alumno y guarda el plan; aquí solo se decide.

export const CLASS_MINUTES = [15, 30, 60] as const;
export type ClassMinutes = (typeof CLASS_MINUTES)[number];
export const isClassMinutes = (v: unknown): v is ClassMinutes => CLASS_MINUTES.includes(v as ClassMinutes);

export const START_LEVELS = [1, 2, 3] as const;
export type StartLevel = (typeof START_LEVELS)[number];
export const isStartLevel = (v: unknown): v is StartLevel => START_LEVELS.includes(v as StartLevel);

export type BlockKind = "repaso" | "nuevas" | "escuchar" | "frases" | "completar" | "ordenar" | "teclear" | "gramatica" | "escribir" | "frase" | "fallos";

/** Un bloque de la clase, ya decidido. `why` se le muestra al alumno. */
export type ClassBlock = {
  kind: BlockKind;
  why: string;
  /** Cuántas cosas trae (en «Lo que falló», como mucho). */
  size: number;
  /** Las palabras, por sentido. */
  senses?: string[];
  /** Gramática: los ejercicios de contenido/gramatica. */
  items?: string[];
  /** Tu frase: las parejas de palabras. */
  tasks?: Task[];
};

export type ClassPlan = { version: 1; minutes: ClassMinutes; /** Lo más importante de hoy, en una línea. */ note: string; newSenses: string[]; blocks: ClassBlock[] };

export const BLOCK_TITLE: Record<BlockKind, string> = {
  repaso: "Repasar",
  nuevas: "Palabras nuevas",
  escuchar: "Escuchar",
  frases: "Escuchar frases",
  completar: "Completar",
  ordenar: "Ordenar",
  teclear: "Teclear",
  gramatica: "Gramática",
  escribir: "Escribir a mano",
  frase: "Tu frase",
  fallos: "Lo que falló",
};

/** Cuánto trae cada bloque, como mucho, y en qué orden van. */
const SHAPE: Record<ClassMinutes, readonly (readonly [BlockKind, number])[]> = {
  15: [["repaso", 10], ["nuevas", 5], ["escuchar", 5], ["completar", 5], ["gramatica", 2], ["frase", 1], ["fallos", 4]],
  30: [["repaso", 20], ["nuevas", 10], ["escuchar", 10], ["completar", 10], ["ordenar", 6], ["gramatica", 4], ["frase", 2], ["fallos", 5]],
  60: [["repaso", 30], ["nuevas", 10], ["escuchar", 10], ["frases", 10], ["completar", 15], ["ordenar", 10], ["teclear", 10], ["gramatica", 8], ["escribir", 8], ["frase", 4], ["fallos", 10]],
};
/** Lo que cabe de un bloque en una clase de `minutes`; 0 si no lleva ese bloque. */
export const sizeOf = (minutes: ClassMinutes, kind: BlockKind) => SHAPE[minutes].find(([k]) => k === kind)?.[1] ?? 0;

/** Segundos por palabra o ejercicio: una estimación. Los que existen en el selector, con su mismo número. */
const SECONDS: Record<BlockKind, number> = { repaso: 20, nuevas: 40, escuchar: 15, frases: 20, completar: 20, ordenar: 25, teclear: 25, gramatica: 45, escribir: 45, frase: 90, fallos: 15 };
const secondsOf = (b: Pick<ClassBlock, "kind" | "size">) => SECONDS[b.kind] * b.size;
export const blockMinutes = (b: Pick<ClassBlock, "kind" | "size">) => Math.max(1, Math.round(secondsOf(b) / 60));
export const planMinutes = (plan: Pick<ClassPlan, "blocks">, from = 0) => Math.max(1, Math.round(plan.blocks.slice(from).reduce((n, b) => n + secondsOf(b), 0) / 60));

/** Media tanda. También lo mínimo que vale la pena abrir de una: con menos, se sigue con la siguiente. */
export const HALF_BATCH = 5;
/** Por debajo de esto en las nuevas de la última clase, hoy van menos. */
const LOW_ACCURACY = 0.6;
/** Con menos palabras no hay opciones falsas con las que preguntar. */
const MIN_CHOICES = 4;

export type FreshWord = { senseId: string; level: number; batch?: Batch };

/** Las primeras `limit` palabras sin ver, sin partir otra tanda si con la que está abierta alcanza. */
export function pickNewWords(fresh: readonly FreshWord[], limit: number): FreshWord[] {
  const keyOf = (w: FreshWord) => (w.batch ? `${w.batch.level}-${w.batch.number}` : `nivel-${w.level}`);
  const out: FreshWord[] = [];
  for (const w of fresh) {
    if (out.length >= limit) break;
    if (out.length >= HALF_BATCH && keyOf(w) !== keyOf(out[out.length - 1])) break;
    out.push(w);
  }
  return out;
}

const words = (n: number) => `${n} ${n === 1 ? "palabra" : "palabras"}`;

export type LastClass = { /** Aciertos a la primera en las nuevas de la última clase. */ hits: number; total: number };

/** Cuántas nuevas van hoy y por qué (regla 2 del brief). */
export function newWordsToday(input: { minutes: ClassMinutes; overdue: number; fresh: readonly FreshWord[]; last: LastClass | null }): { picked: FreshWord[]; note: string } {
  const { minutes, overdue, fresh, last } = input;
  const cap = sizeOf(minutes, "repaso");
  if (!fresh.length) return { picked: [], note: "Ya viste todas las palabras hasta HSK 3: hoy se repasan y se usan." };
  if (overdue > 2 * cap) return { picked: [], note: `Hoy no van palabras nuevas: tienes ${overdue} por repasar.` };
  const full = sizeOf(minutes, "nuevas");
  const struggled = last !== null && last.total >= HALF_BATCH && last.hits / last.total < LOW_ACCURACY;
  const picked = pickNewWords(fresh, overdue > cap || struggled ? HALF_BATCH : full);
  const batch = picked[0].batch;
  const what = batch ? `«${batch.title}»` : `HSK ${picked[0].level}`;
  if (full > HALF_BATCH && overdue > cap) return { picked, note: `Hoy va media tanda, de ${what}: tienes ${overdue} por repasar.` };
  if (full > HALF_BATCH && struggled) return { picked, note: `Hoy va media tanda, de ${what}: en tu última clase acertaste ${last.hits} de ${last.total} respuestas con las nuevas.` };
  return { picked, note: batch ? `Hoy toca ${what}: ${words(picked.length)} que se usan juntas.` : `Hoy van ${words(picked.length)} ${picked.length === 1 ? "nueva" : "nuevas"} de ${what}.` };
}

export type GrammarPick = { title: string; items: string[]; why: string };

export type GrammarInput = {
  questions: readonly Question[];
  /** Palabras que el alumno conoce, con las de hoy. */
  known: ReadonlySet<string>;
  /** Palabras cuyo significado se le puede poner a la vista. */
  explained: (piece: string) => boolean;
  /** Puntos de «Lo que te cuesta», del que más falla al que menos. */
  struggles: readonly string[];
  /** Punto → última vez que lo practicó. */
  practiced: ReadonlyMap<string, string>;
  /** Ejercicios ya acertados: van al final. */
  solved: ReadonlySet<string>;
};

/** Las piezas de un ejercicio que el alumno no ha visto. */
export function unknownPieces(q: Question, known: ReadonlySet<string>): string[] {
  const chars = (piece: string) => [...piece].filter((c) => /\p{Script=Han}/u.test(c));
  // Una pieza compuesta (去学校) vale si se parte entera en palabras conocidas.
  const splits = (text: string): boolean => text === "" || Array.from({ length: Math.min(4, text.length) }, (_, i) => i + 1).some((n) => known.has(text.slice(0, n)) && splits(text.slice(n)));
  const { item } = q;
  const pieces = item.type === "banco" ? [...item.sentences.flatMap((x) => x.pieces), ...item.bank.map((b) => b.piece)] : item.type === "elige" ? [...item.pieces, item.wrong.piece] : item.pieces;
  return [...new Set(pieces.map((p) => chars(p).join("")).filter((p) => p && !splits(p)))];
}

/** Un solo punto, con `n` ejercicios como mucho (regla 4). null si ninguno tiene dos que pueda entender. */
export function pickGrammar(input: GrammarInput, n: number): GrammarPick | null {
  const usable = new Map<string, { q: Question; unknown: number }[]>();
  for (const q of input.questions) {
    const unknown = unknownPieces(q, input.known);
    // La palabra nueva no puede ser lo que se pregunta: su significado a la vista daría la respuesta.
    const { item } = q;
    if (item.type === "elige" && unknown.some((u) => item.pieces[item.gap].includes(u) || item.wrong.piece.includes(u))) continue;
    if (unknown.length > 1 || !unknown.every(input.explained)) continue;
    usable.set(q.point.id, [...(usable.get(q.point.id) ?? []), { q, unknown: unknown.length }]);
  }
  const open = [...usable].filter(([, list]) => list.length >= 2).map(([id]) => id);
  if (!open.length || n < 1) return null;
  const hard = input.struggles.find((id) => open.includes(id));
  const untouched = open.find((id) => !input.practiced.has(id));
  const oldest = [...open].sort((a, b) => (input.practiced.get(a) ?? "").localeCompare(input.practiced.get(b) ?? ""))[0];
  const point = hard ?? untouched ?? oldest;
  const list = usable.get(point) as { q: Question; unknown: number }[];
  const cost = (x: { q: Question; unknown: number }) => 2 * Number(input.solved.has(x.q.item.id)) + x.unknown;
  const items = [...list].sort((a, b) => cost(a) - cost(b)).slice(0, n).map((x) => x.q.item.id);
  const { title } = list[0].q.point;
  return { title, items, why: hard ? `${title}. Es lo que más se te repite.` : untouched ? `${title}. Todavía no lo practicas y ya conoces sus palabras.` : `${title}. Es el que hace más tiempo no practicas.` };
}

export type PlanInput = {
  minutes: ClassMinutes;
  /** Lo vencido, lo más atrasado primero (entero, no solo lo que cabe). */
  overdue: readonly string[];
  /** Lo que aún no ha visto, en orden de estudio, desde su nivel. */
  fresh: readonly FreshWord[];
  /** Lo visto esta semana, lo que mejor acompaña primero. */
  recent: readonly string[];
  last: LastClass | null;
  /** Con las palabras nuevas de hoy, porque deciden qué se puede entender. */
  grammar: (newSenses: readonly string[], n: number) => GrammarPick | null;
  tasks: (newSenses: readonly string[], n: number) => Task[];
};

/** La clase entera. Un bloque sin material no entra, y no se rellena con más palabras nuevas (regla 7). */
export function buildPlan(input: PlanInput): ClassPlan {
  const { minutes, overdue, recent } = input;
  const { picked, note } = newWordsToday({ minutes, overdue: overdue.length, fresh: input.fresh, last: input.last });
  const newSenses = picked.map((w) => w.senseId);
  // El rato de las nuevas que hoy no van se usa en repasar: si no, la cola no baja y las nuevas no vuelven.
  const spare = Math.floor(((sizeOf(minutes, "nuevas") - picked.length) * SECONDS.nuevas) / SECONDS.repaso);
  const review = overdue.slice(0, sizeOf(minutes, "repaso") + spare);
  // Para usarlas: primero las de hoy, luego lo de la semana y, si no llega, lo que se acaba de repasar.
  const pool = [...new Set([...newSenses, ...recent, ...review])];
  const today = newSenses.length;
  const using = (n: number) => (today === 0 ? "Con lo que viste esta semana." : n > today ? `Las ${today} de hoy y ${n - today} de esta semana.` : "Con las palabras de hoy.");

  const block = (kind: BlockKind, max: number): ClassBlock | null => {
    if (kind === "repaso") {
      const rest = overdue.length - review.length;
      return review.length ? { kind, size: review.length, senses: [...review], why: rest > 0 ? `Lo más atrasado primero. Quedan ${rest} para otro día.` : "Lo que ya te toca volver a ver." } : null;
    }
    if (kind === "nuevas") return today ? { kind, size: today, senses: newSenses, why: note } : null;
    if (kind === "gramatica") {
      const g = input.grammar(newSenses, max);
      return g && { kind, size: g.items.length, items: g.items, why: g.why };
    }
    if (kind === "frase") {
      const tasks = input.tasks(newSenses, max);
      return tasks.length ? { kind, size: tasks.length, tasks, why: `Escribes ${tasks.length === 1 ? "una frase tuya" : `${tasks.length} frases tuyas`} con ${today ? "palabras de hoy" : "palabras que ya viste"} y la IA te la corrige.` } : null;
    }
    if (kind === "fallos") return { kind, size: max, why: "Lo de hoy que no salió a la primera, preguntado de otra forma." };
    const senses = pool.slice(0, max);
    return senses.length >= MIN_CHOICES ? { kind, size: senses.length, senses, why: using(senses.length) } : null;
  };
  const blocks = SHAPE[minutes].flatMap(([kind, max]) => block(kind, max) ?? []);
  // «Lo que falló» solo no es una clase: no habría nada que hubiera podido fallar.
  return { version: 1, minutes, note, newSenses, blocks: blocks.some((b) => b.kind !== "fallos") ? blocks : [] };
}

export type ClassAnswer = { exercise: string; senseId: string | null; item: string | null; hit: boolean; at: string };

/** La primera respuesta a cada cosa en cada ejercicio: es la que cuenta, aunque se repita el bloque. */
export function firstAnswers<T extends ClassAnswer>(answers: readonly T[]): T[] {
  const out = new Map<string, T>();
  for (const a of [...answers].sort((x, y) => x.at.localeCompare(y.at))) {
    const key = `${a.exercise}:${a.exercise === "gramatica" ? a.item : a.senseId}`;
    if (!out.has(key)) out.set(key, a);
  }
  return [...out.values()];
}

/** El ejercicio de «Lo que falló»: ningún otro bloque lo usa, así que siempre se pregunta de otra forma. */
export const RETRY_EXERCISE = "elegir";
/** En estos, el fallo es de la frase o del punto y no de la palabra. */
const NOT_ABOUT_THE_WORD = ["gramatica", "corregir"];

/** Qué palabras vuelven en «Lo que falló»: las de hoy, de la más fallada a la menos, y luego las que le cuestan (regla 6). */
export function wordsToRetry(answers: readonly ClassAnswer[], struggles: readonly string[], n: number): string[] {
  const misses = new Map<string, number>();
  for (const a of firstAnswers(answers)) {
    if (a.hit || !a.senseId || a.exercise === RETRY_EXERCISE || NOT_ABOUT_THE_WORD.includes(a.exercise)) continue;
    misses.set(a.senseId, (misses.get(a.senseId) ?? 0) + 1);
  }
  const today = [...misses].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return [...new Set([...today, ...struggles])].slice(0, n);
}

/** Aciertos a la primera sobre las palabras nuevas de una clase, sin contar «Lo que falló». */
export function accuracyOnNew(answers: readonly ClassAnswer[], newSenses: readonly string[]): LastClass {
  const about = firstAnswers(answers).filter((a) => a.senseId !== null && newSenses.includes(a.senseId) && a.exercise !== RETRY_EXERCISE && !NOT_ABOUT_THE_WORD.includes(a.exercise));
  return { hits: about.filter((a) => a.hit).length, total: about.length };
}

const KINDS = Object.keys(BLOCK_TITLE);
const strings = (v: unknown) => v === undefined || (Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === "string"));

/** El plan guardado, si tiene la forma esperada. Lo escribió el servidor, pero la fila es del alumno. */
export function parsePlan(value: unknown): ClassPlan | null {
  const p = value as ClassPlan | null;
  if (!p || typeof p !== "object" || p.version !== 1 || !isClassMinutes(p.minutes) || typeof p.note !== "string" || !Array.isArray(p.newSenses) || !strings(p.newSenses) || !Array.isArray(p.blocks)) return null;
  const ok = p.blocks.every((b) => b && KINDS.includes(b.kind) && typeof b.why === "string" && Number.isInteger(b.size) && b.size > 0 && strings(b.senses) && strings(b.items) && (b.tasks === undefined || (Array.isArray(b.tasks) && b.tasks.every((t) => Array.isArray(t) && t.length === 2 && t.every((w) => typeof w?.hanzi === "string" && typeof w.pinyin === "string" && typeof w.meaning === "string")))));
  return ok && p.blocks.length > 0 ? p : null;
}
