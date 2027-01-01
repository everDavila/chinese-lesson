import { limaDay } from "./answer-memory.ts";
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

export type BlockKind = "repaso" | "comprobar" | "nuevas" | "escuchar" | "frases" | "completar" | "ordenar" | "teclear" | "gramatica" | "escribir" | "frase" | "fallos";

/** Un bloque de la clase, ya decidido. `why` se le muestra al alumno. */
export type ClassBlock = {
  kind: BlockKind;
  why: string;
  /** Cuántas cosas trae (en «Lo que falló», como mucho). */
  size: number;
  /** Las palabras, por sentido. Falta mientras la clase no sepa cuáles serán las nuevas (isUnsettled). */
  senses?: string[];
  /** Gramática: los ejercicios de contenido/gramatica. */
  items?: string[];
  /** Tu frase: las parejas de palabras. */
  tasks?: Task[];
};

export type ClassPlan = { version: 1; minutes: ClassMinutes; /** Lo más importante de hoy, en una línea. */ note: string; newSenses: string[]; blocks: ClassBlock[] };

export const BLOCK_TITLE: Record<BlockKind, string> = {
  repaso: "Repasar",
  comprobar: "¿Ya las sabes?",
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
  15: [["repaso", 10], ["comprobar", 12], ["nuevas", 5], ["escuchar", 5], ["completar", 5], ["gramatica", 2], ["frase", 1], ["fallos", 4]],
  30: [["repaso", 20], ["comprobar", 24], ["nuevas", 10], ["escuchar", 10], ["completar", 10], ["ordenar", 6], ["gramatica", 4], ["frase", 2], ["fallos", 5]],
  60: [["repaso", 30], ["comprobar", 24], ["nuevas", 10], ["escuchar", 10], ["frases", 10], ["completar", 15], ["ordenar", 10], ["teclear", 10], ["gramatica", 8], ["escribir", 8], ["frase", 4], ["fallos", 10]],
};
/**
 * En el laboratorio, la clase abre con frases de oído y no con tarjetas: es corto y se responde. Con el repaso primero, Ever
 * dejó dos clases seguidas a mitad de las tarjetas (2026-12-29 y 30). No alarga la clase: ocupa el sitio de lo que se oía después.
 */
const OPENING: Record<ClassMinutes, number> = { 15: 5, 30: 5, 60: 10 };
/** Lo que queda por oír más adelante en una clase que abrió con frases. */
const AFTER_OPENING: Record<ClassMinutes, Partial<Record<BlockKind, number>>> = { 15: { escuchar: 0 }, 30: { escuchar: 5 }, 60: { frases: 0 } };
/** Lo que cabe de un bloque en una clase de `minutes`; 0 si no lleva ese bloque. */
export const sizeOf = (minutes: ClassMinutes, kind: BlockKind) => SHAPE[minutes].find(([k]) => k === kind)?.[1] ?? 0;

/** Segundos por palabra o ejercicio: una estimación. Los que existen en el selector, con su mismo número. */
const SECONDS: Record<BlockKind, number> = { repaso: 20, comprobar: 8, nuevas: 40, escuchar: 15, frases: 20, completar: 20, ordenar: 25, teclear: 25, gramatica: 45, escribir: 45, frase: 90, fallos: 15 };
const secondsOf = (b: Pick<ClassBlock, "kind" | "size">) => SECONDS[b.kind] * b.size;
/**
 * Cuánto dura «Repasar» como mucho: un tercio de la clase, y nunca menos de lo que la portada anuncia. Quien estudia la
 * ficha entera tarda minutos por palabra, y sin tope el repaso se come la clase (Ever, 2026-12-29). 0 si no hay repaso.
 */
export function reviewLimitMs(plan: Pick<ClassPlan, "minutes" | "blocks">): number {
  const review = plan.blocks.find((b) => b.kind === "repaso");
  return review ? Math.max((plan.minutes / 3) * 60, secondsOf(review)) * 1000 : 0;
}
/** Lo que ya duró «Repasar» al retomar en `block`: se guarda el tiempo de toda la clase, así que se resta lo previsto para lo de antes. */
export function reviewedMs(plan: Pick<ClassPlan, "blocks">, block: number, activeMs: number): number {
  if (block !== plan.blocks.findIndex((b) => b.kind === "repaso")) return 0;
  return Math.max(0, activeMs - plan.blocks.slice(0, block).reduce((n, b) => n + secondsOf(b), 0) * 1000);
}
export const blockMinutes = (b: Pick<ClassBlock, "kind" | "size">) => Math.max(1, Math.round(secondsOf(b) / 60));
export const planMinutes = (plan: Pick<ClassPlan, "blocks">, from = 0) => Math.max(1, Math.round(plan.blocks.slice(from).reduce((n, b) => n + secondsOf(b), 0) / 60));

/** Media tanda. También lo mínimo que vale la pena abrir de una: con menos, se sigue con la siguiente. */
export const HALF_BATCH = 5;
/** Con mucho atraso van estas pocas: aprender algo desde el primer día sin que el repaso deje de avanzar. */
const FEW_NEW = 2;
/** Con más de estas clases de repaso por delante, ninguna: ahí la cola ya no bajaría. */
const TOO_FAR_BEHIND = 15;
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

/** Cuántas nuevas caben hoy, como mucho, y si algo las recorta (regla 2 del brief). */
function newLimit({ minutes, overdue, last }: { minutes: ClassMinutes; overdue: number; last: LastClass | null }): { limit: number; cut: string | null } {
  const full = sizeOf(minutes, "nuevas");
  const cap = sizeOf(minutes, "repaso");
  const late = overdue > cap;
  const struggled = last !== null && last.total >= HALF_BATCH && last.hits / last.total < LOW_ACCURACY;
  const limit = overdue > 2 * cap ? FEW_NEW : late || struggled ? HALF_BATCH : full;
  if (limit === full) return { limit, cut: null };
  return { limit, cut: late ? `tienes ${overdue} por repasar` : `en tu última clase acertaste ${last?.hits} de ${last?.total} respuestas con las nuevas` };
}

/** Lo que se dice de las nuevas de hoy: el tema, si todas son de la misma tanda. */
function noteFor(picked: readonly FreshWord[]): string {
  const [{ batch, level }] = picked;
  const { length: n } = picked;
  const same = picked.every((w) => w.batch?.level === batch?.level && w.batch?.number === batch?.number);
  if (batch && same) return `Hoy toca «${batch.title}»: ${words(n)} que se usan juntas.`;
  return `Hoy ${n === 1 ? "va" : "van"} ${words(n)} ${n === 1 ? "nueva" : "nuevas"}${picked.every((w) => w.level === level) ? ` de HSK ${level}` : ""}.`;
}

/** Lo mismo, cuando hoy van menos que de costumbre: dice por qué. */
function noteCut(picked: readonly FreshWord[], limit: number, cut: string): string {
  const [{ batch, level }] = picked;
  const { length: n } = picked;
  const from = batch ? `«${batch.title}»` : `HSK ${level}`;
  return `${limit === FEW_NEW ? `Hoy ${n === 1 ? "va" : "van"} solo ${words(n)} ${n === 1 ? "nueva" : "nuevas"}` : "Hoy va media tanda"}, de ${from}: ${cut}.`;
}

/** Cuántas nuevas van hoy y por qué (regla 2 del brief). */
export function newWordsToday(input: { minutes: ClassMinutes; overdue: number; fresh: readonly FreshWord[]; last: LastClass | null }): { picked: FreshWord[]; note: string } {
  const { minutes, overdue, fresh, last } = input;
  const cap = sizeOf(minutes, "repaso");
  if (!fresh.length) return { picked: [], note: "Ya viste todas las palabras hasta HSK 3: hoy se repasan y se usan." };
  if (overdue > TOO_FAR_BEHIND * cap) return { picked: [], note: `Hoy no van palabras nuevas: tienes ${overdue} por repasar.` };
  const { limit, cut } = newLimit({ minutes, overdue, last });
  const picked = pickNewWords(fresh, limit);
  return { picked, note: cut ? noteCut(picked, limit, cut) : noteFor(picked) };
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
  /** Lo que toca repasar, en el orden de reviewQueue (entero, no solo lo que cabe). */
  overdue: readonly string[];
  /** Lo que aprendió en sus últimas clases: para decirlo en el motivo del repaso. */
  justLearned?: ReadonlySet<string>;
  /** Lo que aún no ha visto, en orden de estudio, desde su nivel. */
  fresh: readonly FreshWord[];
  /** Lo visto esta semana, lo que mejor acompaña primero. */
  recent: readonly string[];
  /** Lo que toca volver a oír, en orden (earQueue). */
  ear?: readonly string[];
  last: LastClass | null;
  /** Abre con frases de oído: en prueba en /lab/clase; la de Inicio sigue abriendo con el repaso. */
  openWithPhrases?: boolean;
  /** Para preguntar antes de enseñar. Sin esto, las nuevas salen de `fresh` sin preguntar. */
  check?: { /** Las que no supo en otra clase y aún no se le enseñan, en orden de estudio. */ pending: readonly FreshWord[]; /** Las que toca preguntar, en orden. */ ask: readonly string[] };
  /** Con las palabras nuevas de hoy, porque deciden qué se puede entender. */
  grammar: (newSenses: readonly string[], n: number) => GrammarPick | null;
  tasks: (newSenses: readonly string[], n: number) => Task[];
};

/** De cada cuatro que se preguntan, una es de los niveles que se salta: ahí puede haber huecos. */
export function mixToAsk<T>(current: readonly T[], skipped: readonly T[]): T[] {
  const out: T[] = [];
  const [a, b] = [[...current], [...skipped]];
  while (a.length || b.length) out.push(...a.splice(0, 3), ...b.splice(0, 1));
  return out;
}

/** Medio día de margen: la clase no empieza siempre a la misma hora, y lo de ayer venció «24 horas después». */
const HALF_DAY = 43_200_000;
/** Lo aprendido en las clases de estos últimos días se repasa sin hacer la cola. */
export const JUST_LEARNED_DAYS = 4;

/**
 * El orden del repaso: lo que aprendió en sus últimas clases, alternado con lo más atrasado. Solo por atraso, con mucha
 * cola, lo de ayer esperaría días detrás de ella; alternados, ninguno de los dos tapa al otro.
 */
export function reviewQueue(words: readonly { id: string; dueAt: number }[], justLearned: ReadonlySet<string>, now: number): string[] {
  const byDue = [...words].sort((a, b) => a.dueAt - b.dueAt);
  const recent = byDue.filter((w) => justLearned.has(w.id) && w.dueAt - HALF_DAY <= now);
  const old = byDue.filter((w) => !justLearned.has(w.id) && w.dueAt <= now);
  return Array.from({ length: Math.max(recent.length, old.length) }, (_, i) => [recent[i]?.id, old[i]?.id]).flat().filter((id) => id !== undefined);
}

/** Por qué estas palabras y qué pasa con las demás. Sin «atrasado»: el alumno lo leía como que él iba tarde. */
function reviewNote(rest: number, recent: boolean): string {
  const which = recent ? "Repasas lo de tus últimas clases y las palabras que llevas más tiempo sin repasar." : "Empezamos por las palabras que llevas más tiempo sin repasar.";
  return `${which} ${rest === 1 ? "Otra queda para la próxima clase." : `Otras ${rest} quedan para las próximas clases.`}`;
}

export type HeardAnswer = { senseId: string; hit: boolean; at: string };
/** Días hasta volver a oír una palabra, según en cuántos días seguidos la acertó de oído. */
const EAR_GAPS = [1, 3, 10, 30, 90];

/**
 * Lo que toca volver a oír, de lo más urgente a lo menos: reconocer una palabra al leerla no dice nada de oírla.
 * `seen`: las que ya vio, en el orden en que esperan las que nunca oyó en un ejercicio. Van alternadas con las vencidas
 * para que ninguna de las dos colas tape a la otra.
 */
export function earQueue(seen: readonly string[], heard: readonly HeardAnswer[], now: number): string[] {
  const days = new Map<string, Map<string, { hit: boolean; at: number }>>();
  for (const a of [...heard].sort((x, y) => x.at.localeCompare(y.at))) {
    const mine = days.get(a.senseId) ?? new Map<string, { hit: boolean; at: number }>();
    days.set(a.senseId, mine);
    // De cada día cuenta la primera respuesta: repetirla al rato no es recordarla.
    const day = limaDay(a.at);
    if (!mine.has(day)) mine.set(day, { hit: a.hit, at: Date.parse(a.at) });
  }
  const today = limaDay(new Date(now).toISOString());
  const never: string[] = [];
  const due: { id: string; at: number }[] = [];
  for (const id of new Set(seen)) {
    const mine = days.get(id);
    if (!mine) { never.push(id); continue; }
    if (mine.has(today)) continue;
    const list = [...mine.values()];
    const streak = list.length - 1 - list.findLastIndex((x) => !x.hit);
    const at = list[list.length - 1].at + EAR_GAPS[Math.min(Math.max(streak - 1, 0), EAR_GAPS.length - 1)] * 86_400_000;
    if (at - HALF_DAY <= now) due.push({ id, at });
  }
  due.sort((a, b) => a.at - b.at);
  return Array.from({ length: Math.max(never.length, due.length) }, (_, i) => [due[i]?.id, never[i]]).flat().filter((id) => id !== undefined);
}

/**
 * Reparte lo que se oye hoy: primero lo que toca volver a oír y, si sobra sitio, lo de siempre. Las nuevas ya suenan al
 * enseñarlas, y de oído se preguntan en la clase siguiente. Lo que fue en un bloque no repite en el otro si hay más.
 */
function listeningOf(ear: readonly string[], newSenses: readonly string[], pool: readonly string[]) {
  const used = new Set<string>();
  const waiting = ear.filter((id) => !newSenses.includes(id));
  return (max: number) => {
    const again = waiting.filter((id) => !used.has(id)).slice(0, max);
    const rest = [...pool.filter((id) => !used.has(id)), ...pool.filter((id) => used.has(id))].filter((id) => !again.includes(id)).slice(0, max - again.length);
    const senses = [...again, ...rest];
    senses.forEach((id) => used.add(id));
    return { senses, again: again.length };
  };
}

/**
 * Las frases con las que abre la clase, de lo que toca volver a oír. Sin las del repaso de hoy: al corregir se ve qué
 * significan, y la tarjeta ya no preguntaría nada. null si no hay bastantes, y la clase va como siempre.
 */
function openingBlock(minutes: ClassMinutes, ear: readonly string[], review: readonly string[]): (ClassBlock & { senses: string[] }) | null {
  const senses = ear.filter((id) => !review.includes(id)).slice(0, OPENING[minutes]);
  return senses.length >= MIN_CHOICES ? { kind: "frases", size: senses.length, senses, why: "Para entrar en calor: frases con palabras que ya viste." } : null;
}

/** Los bloques en los que se usan las palabras, después de las nuevas. `opened`: lo que ya se oyó al abrir, si se abrió así. */
function usingBlocks(input: Pick<PlanInput, "minutes" | "recent" | "ear" | "grammar" | "tasks">, newSenses: readonly string[], review: readonly string[], opened: readonly string[] | null): ClassBlock[] {
  // Para usarlas: primero las de hoy, luego lo de la semana y, si no llega, lo que se acaba de repasar.
  const pool = [...new Set([...newSenses, ...input.recent, ...review])];
  const today = newSenses.length;
  const using = (n: number) => (today === 0 ? "Con lo que viste esta semana." : n > today ? `Las ${today} de hoy y ${n - today} de esta semana.` : "Con las palabras de hoy.");
  const byEar = listeningOf((input.ear ?? []).filter((id) => !opened?.includes(id)), newSenses, pool);
  return SHAPE[input.minutes].flatMap(([kind, full]): ClassBlock[] => {
    const max = (opened && AFTER_OPENING[input.minutes][kind]) ?? full;
    if (max === 0) return [];
    if (kind === "escuchar" || kind === "frases") {
      const { senses, again } = byEar(max);
      const why = !again ? using(senses.length) : again < senses.length ? `${again} que ya viste y toca volver a oír, y ${senses.length - again} más.` : "Palabras que ya viste y toca volver a oír.";
      return senses.length >= MIN_CHOICES ? [{ kind, size: senses.length, senses, why }] : [];
    }
    if (kind === "repaso" || kind === "comprobar" || kind === "nuevas") return [];
    if (kind === "gramatica") {
      const g = input.grammar(newSenses, max);
      return g ? [{ kind, size: g.items.length, items: g.items, why: g.why }] : [];
    }
    if (kind === "frase") {
      const tasks = input.tasks(newSenses, max);
      return tasks.length ? [{ kind, size: tasks.length, tasks, why: `Escribes ${tasks.length === 1 ? "una frase tuya" : `${tasks.length} frases tuyas`} con ${today ? "palabras de hoy" : "palabras que ya viste"} y la IA te la corrige.` }] : [];
    }
    if (kind === "fallos") return [{ kind, size: max, why: "Lo de hoy que no salió a la primera, preguntado de otra forma." }];
    const senses = pool.slice(0, max);
    return senses.length >= MIN_CHOICES ? [{ kind, size: senses.length, senses, why: using(senses.length) }] : [];
  });
}

/** Cuántos repasos caben en el rato de las nuevas que no van. */
const reviewsFor = (missing: number) => Math.floor((missing * SECONDS.nuevas) / SECONDS.repaso);

/** La clase entera. Un bloque sin material no entra, y no se rellena con más palabras nuevas (regla 7). */
export function buildPlan(input: PlanInput): ClassPlan {
  const { minutes, overdue, fresh, last, check } = input;
  let { picked, note } = newWordsToday({ minutes, overdue: overdue.length, fresh, last });
  let limit = picked.length;
  let ask: readonly string[] = [];
  if (check && picked.length) {
    const today = newLimit({ minutes, overdue: overdue.length, last });
    ({ limit } = today);
    ask = check.pending.length >= limit ? [] : check.ask.slice(0, sizeOf(minutes, "comprobar"));
    if (ask.length < MIN_CHOICES) {
      // Ya hay bastantes que no supo, o quedan muy pocas por preguntar: se enseñan sin más.
      ask = [];
      const waiting = new Set(check.pending.map((w) => w.senseId));
      picked = [...check.pending, ...fresh.filter((w) => !waiting.has(w.senseId))].slice(0, limit);
      note = today.cut ? noteCut(picked, limit, today.cut) : noteFor(picked);
    } else {
      picked = [];
      note = `Primero dime cuáles de estas ${ask.length} ya sabes: las demás son tus palabras nuevas.${today.cut ? ` Hoy van ${limit} como mucho: ${today.cut}.` : ""}`;
    }
  }
  const newSenses = picked.map((w) => w.senseId);
  // El rato de las nuevas que hoy no van se usa en repasar: si no, la cola no baja y las nuevas no vuelven.
  const review = overdue.slice(0, sizeOf(minutes, "repaso") + reviewsFor(sizeOf(minutes, "nuevas") - (ask.length ? limit : picked.length)));
  const rest = overdue.length - review.length;
  const opening = input.openWithPhrases ? openingBlock(minutes, input.ear ?? [], review) : null;
  const opened = opening?.senses ?? null;
  const blocks: ClassBlock[] = opening ? [opening] : [];
  if (review.length) blocks.push({ kind: "repaso", size: review.length, senses: [...review], why: rest > 0 ? reviewNote(rest, review.some((id) => input.justLearned?.has(id))) : "Lo que ya te toca volver a ver." });
  if (ask.length) {
    blocks.push({ kind: "comprobar", size: ask.length, senses: [...ask], why: "Las que ya sepas no te las enseño. Las demás son tus palabras nuevas." });
    // Un adelanto con los tamaños de costumbre: settlePlan pone las palabras.
    blocks.push({ kind: "nuevas", size: limit, why: "Las que no sepas." });
    const guess = Array.from({ length: limit }, (_, i) => `?${i}`);
    for (const b of usingBlocks({ ...input, grammar: () => null, tasks: (_, n) => Array.from({ length: n }, () => [] as unknown as Task) }, guess, review, opened)) blocks.push({ kind: b.kind, size: b.size, why: b.why });
  } else {
    if (newSenses.length) blocks.push({ kind: "nuevas", size: newSenses.length, senses: newSenses, why: note });
    blocks.push(...usingBlocks(input, newSenses, review, opened));
  }
  // «Lo que falló» solo no es una clase: no habría nada que hubiera podido fallar.
  return { version: 1, minutes, note, newSenses, blocks: blocks.some((b) => b.kind !== "fallos") ? blocks : [] };
}

export type AskedTopic = { title: string; /** Las que no ha visto, en el orden en que se enseñan. */ fresh: readonly string[]; /** Las que ya vio. */ seen: readonly string[] };

/** Cuántas nuevas caben en una clase pedida: aunque haya atraso, media tanda; con menos no se aprende el tema. */
export const askedLimit = (input: Pick<PlanInput, "minutes" | "last"> & { overdue: number }) => (newLimit(input).cut ? HALF_BATCH : sizeOf(input.minutes, "nuevas"));

/** La clase de un tema que pidió el alumno («Pide tu clase»). Lo demás, repaso y oído, sigue como en cualquier clase. */
export function buildAskedPlan(input: PlanInput, { title, fresh, seen }: AskedTopic): ClassPlan {
  const { minutes } = input;
  const newSenses = fresh.slice(0, askedLimit({ ...input, overdue: input.overdue.length }));
  const missing = sizeOf(minutes, "nuevas") - newSenses.length;
  const queue = input.overdue.filter((id) => !newSenses.includes(id));
  const review = queue.slice(0, sizeOf(minutes, "repaso") + reviewsFor(missing));
  const rest = queue.length - review.length;
  const note = newSenses.length ? `Pediste «${title}»: hoy ${newSenses.length === 1 ? "va" : "van"} ${words(newSenses.length)} ${newSenses.length === 1 ? "nueva" : "nuevas"} de ese tema.` : `Pediste «${title}»: ya viste sus palabras, así que hoy las usas.`;
  // Las del tema que ya vio van detrás de las nuevas: los ejercicios siguen siendo de lo que pidió.
  const recent = [...new Set([...seen, ...input.recent])];
  const using = usingBlocks({ ...input, recent }, newSenses, review, null).map((b) => (b.senses && (b.kind !== "escuchar" && b.kind !== "frases") ? { ...b, why: b.senses.every((id) => newSenses.includes(id) || seen.includes(id)) ? `Con las palabras de «${title}».` : `Primero las de «${title}» y luego otras que ya viste.` } : b));
  const blocks: ClassBlock[] = [
    ...(review.length ? [{ kind: "repaso" as const, size: review.length, senses: review, why: rest > 0 ? reviewNote(rest, review.some((id) => input.justLearned?.has(id))) : "Lo que ya te toca volver a ver." }] : []),
    ...(newSenses.length ? [{ kind: "nuevas" as const, size: newSenses.length, senses: newSenses, why: note }] : []),
    ...using,
  ];
  return { version: 1, minutes, note, newSenses, blocks: blocks.some((b) => b.kind !== "fallos") ? blocks : [] };
}

/** La clase espera a que responda «¿Ya las sabes?» para decidir las palabras nuevas. */
export const isUnsettled = (plan: Pick<ClassPlan, "blocks">) => plan.blocks.some((b) => b.kind === "nuevas" && !b.senses);

/** Completa el plan tras «¿Ya las sabes?». `missed`: todas las que no supo y aún no se le enseñan, en orden de estudio. */
export function settlePlan(plan: ClassPlan, input: Pick<PlanInput, "overdue" | "recent" | "ear" | "grammar" | "tasks"> & { missed: readonly FreshWord[] }): ClassPlan {
  const at = plan.blocks.findIndex((b) => b.kind === "comprobar");
  if (at < 0 || !isUnsettled(plan)) return plan;
  const limit = plan.blocks.find((b) => b.kind === "nuevas")?.size ?? 0;
  const picked = input.missed.slice(0, limit);
  const newSenses = picked.map((w) => w.senseId);
  const review = plan.blocks.slice(0, at).flatMap((b) => (b.kind === "repaso" ? b.senses ?? [] : []));
  const opened = plan.blocks.slice(0, at).find((b) => b.kind === "frases")?.senses ?? null;
  const more = input.overdue.filter((id) => !review.includes(id)).slice(0, reviewsFor(limit - picked.length));
  const note = picked.length ? noteFor(picked) : "Hoy no hay palabras nuevas: las que te pregunté ya las sabías.";
  return {
    ...plan,
    note,
    newSenses,
    blocks: [
      ...plan.blocks.slice(0, at + 1),
      ...(more.length ? [{ kind: "repaso" as const, size: more.length, senses: more, why: "Como ya sabías varias, ese rato va en más repaso." }] : []),
      ...(picked.length ? [{ kind: "nuevas" as const, size: picked.length, senses: newSenses, why: note }] : []),
      ...usingBlocks({ ...input, minutes: plan.minutes }, newSenses, [...review, ...more], opened),
    ],
  };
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
