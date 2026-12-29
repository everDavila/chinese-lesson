// Memoria de respuestas (BRIEF-CLASE-DE-HOY.md, pieza 1). Funciones puras: qué tipo de error fue una
// respuesta, qué se guarda y qué se repite lo bastante como para decir «te cuesta». Lo decide el
// código, sin IA. La tabla es student_answers; la acción, src/actions/answers.ts.
import { tonePair } from "./sounds.ts";

export const ANSWER_EXERCISES = ["emparejar", "tonos", "escuchar", "completar", "elegir", "pinyin", "sonidos", "ordenar", "gramatica", "frases", "teclear", "corregir", "conversa", "responde"] as const;
export type AnswerExercise = (typeof ANSWER_EXERCISES)[number];

/**
 * word: eligió otra palabra · sound: la confundió por el sonido · tone: solo cambia el tono ·
 * syllable: otras letras en el pinyin · order: piezas fuera de sitio · lo demás es de Gramática.
 */
export const ERROR_KINDS = ["word", "sound", "tone", "syllable", "order", "missing_piece", "typical", "meaning", "incorrect", "gave_up"] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/** Lo que cada ejercicio cuenta de un fallo. */
export type AnswerDetail = { kind: ErrorKind; chosenSense?: string; chosen?: string; expected?: string };

export type AnswerInput = {
  exercise: AnswerExercise;
  sessionId: string;
  senseId?: string;
  item?: string;
  hit: boolean;
  /** Obligatorio si falló; si acertó se ignora, salvo `expected` en Tonos. */
  detail?: AnswerDetail;
  msTotal?: number;
  /** La «Clase de hoy» en la que se dio, si fue en una. */
  classId?: string;
};

type Option = { id: string; hanzi: string; pinyin: string };

/** Fallo al elegir otra palabra. Con `bySound` (Escuchar, ¿Cómo se lee?) distingue si solo cambiaba el tono. */
export function wrongOption(right: Option, chosen: Option, bySound = false): AnswerDetail {
  const kind = !bySound ? "word" : tonePair(right.pinyin, chosen.pinyin) ? "tone" : "sound";
  const label = (o: Option) => [o.hanzi, o.pinyin].filter(Boolean).join(" ");
  return { kind, chosenSense: chosen.id, chosen: label(chosen), expected: label(right) };
}

/** Fila de student_answers; null si algo no tiene la forma esperada. */
export type AnswerRow = {
  id: string;
  session_id: string;
  exercise: AnswerExercise;
  sense_id: string | null;
  item: string | null;
  hit: boolean;
  error_kind: ErrorKind | null;
  chosen_sense: string | null;
  chosen: string | null;
  expected: string | null;
  ms_total: number | null;
  /** Solo va si fue en una clase. */
  class_id?: string;
  at: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
/** Un reloj adelantado no puede dejar respuestas en el futuro. */
const MAX_SKEW_MS = 5 * 60_000;

export function toAnswerRow(a: AnswerInput, id: string, at: string, now: Date): AnswerRow | null {
  if (!a || typeof a !== "object" || !UUID.test(id) || !uuid(a.sessionId) || typeof a.hit !== "boolean") return null;
  if (!ANSWER_EXERCISES.includes(a.exercise)) return null;
  const when = Date.parse(at);
  if (Number.isNaN(when)) return null;
  const senseId = uuid(a.senseId);
  const item = text(a.item, 60);
  if (!senseId && !item) return null;
  const d = a.hit ? null : a.detail;
  if (!a.hit && (!d || !ERROR_KINDS.includes(d.kind))) return null;
  const ms = a.msTotal;
  const classId = uuid(a.classId);
  return {
    id,
    session_id: a.sessionId,
    exercise: a.exercise,
    sense_id: senseId,
    item,
    hit: a.hit,
    error_kind: d?.kind ?? null,
    chosen_sense: uuid(d?.chosenSense),
    chosen: text(d?.chosen, 80),
    // En Tonos también al acertar: sin los tonos de la palabra no se sabe qué par se superó.
    expected: text((a.exercise === "tonos" ? a.detail : d)?.expected, 80),
    ms_total: Number.isInteger(ms) && (ms as number) >= 0 && (ms as number) <= 86_400_000 ? (ms as number) : null,
    ...(classId ? { class_id: classId } : {}),
    at: new Date(when > now.getTime() + MAX_SKEW_MS ? now : when).toISOString(),
  };
}

// ── Lo que te cuesta ────────────────────────────────────────────────────

/** Entra con 3 fallos en al menos 2 días distintos: un mal día no es un diagnóstico. */
export const STRUGGLE_MISSES = 3;
export const STRUGGLE_DAYS = 2;
/** Sale con 3 aciertos seguidos sobre lo mismo. */
export const RECOVERED_HITS = 3;

export type PastAnswer = {
  exercise: AnswerExercise;
  senseId: string | null;
  item: string | null;
  hit: boolean;
  kind: ErrorKind | null;
  chosenSense: string | null;
  chosen: string | null;
  expected: string | null;
  at: string;
};

export type Struggle = {
  /** pair: dos palabras que se confunden · tones: dos tonos · grammar: un punto · word: una palabra en un ejercicio. */
  type: "pair" | "tones" | "grammar" | "word";
  key: string;
  exercise: AnswerExercise;
  /** Las palabras falladas (o las dos del par), para practicarlas. */
  senses: string[];
  tones?: [number, number];
  /** Id del punto de gramática. */
  point?: string;
  misses: number;
  attempts: number;
  lastAt: string;
};

/** «xiang-yao-1» y «xiang-yao-ordena-1» → «xiang-yao»: los ejercicios de un punto comparten prefijo. */
export const grammarPoint = (item: string) => item.replace(/(-(ordena|elige|al-reves|traza))?-\d+$/, "");

/** El día en Lima (UTC-5, sin horario de verano), como el resto de los límites diarios. */
export const limaDay = (at: string) => new Date(Date.parse(at) - 5 * 3600_000).toISOString().slice(0, 10);

const toneList = (s: string | null) => (s && /^[1-5](-[1-5])*$/.test(s) ? s.split("-").map(Number) : []);

/** Los pares de tonos cruzados en una respuesta de Tonos («3-4» esperado, «2-4» marcado → [2, 3]). */
function crossedTones(a: PastAnswer): [number, number][] {
  const want = toneList(a.expected);
  const got = toneList(a.chosen);
  if (want.length !== got.length) return [];
  const seen = new Map<string, [number, number]>();
  want.forEach((t, i) => {
    if (t === got[i]) return;
    const pair: [number, number] = t < got[i] ? [t, got[i]] : [got[i], t];
    seen.set(pair.join("-"), pair);
  });
  return [...seen.values()];
}

type Group = Pick<Struggle, "type" | "key" | "exercise" | "tones" | "point"> & { senses: Set<string>; touches: (a: PastAnswer) => boolean; blames: (a: PastAnswer) => boolean };

/** De qué va un fallo: los grupos a los que suma. */
function groupsOf(a: PastAnswer): Group[] {
  if (a.hit) return [];
  // «Corregir mi chino» guarda el punto de gramática que dijo la IA: suma al mismo que Gramática.
  // Sin punto no culpa a nadie: de una frase entera no se sabe cuál de las dos palabras costó.
  if (a.exercise === "gramatica" || a.exercise === "corregir" || a.exercise === "conversa") {
    if (!a.item) return [];
    const point = grammarPoint(a.item);
    const same = (x: PastAnswer) => (x.exercise === "gramatica" || x.exercise === "corregir" || x.exercise === "conversa") && x.item !== null && grammarPoint(x.item) === point;
    return [{ type: "grammar", key: `g:${point}`, exercise: a.exercise, point, senses: new Set(), touches: same, blames: same }];
  }
  if (!a.senseId) return [];
  if (a.exercise === "tonos") {
    return crossedTones(a).map((tones) => ({
      type: "tones", key: `t:${tones.join("-")}`, exercise: a.exercise, tones, senses: new Set([a.senseId as string]),
      // Un intento cuenta si la palabra traía alguno de los dos tonos.
      touches: (x) => x.exercise === "tonos" && (x.hit ? toneList(x.expected).some((t) => tones.includes(t)) : crossedTones(x).some((p) => p.join() === tones.join())),
      blames: (x) => crossedTones(x).some((p) => p.join() === tones.join()),
    }));
  }
  if (a.chosenSense && a.chosenSense !== a.senseId) {
    const pair = [a.senseId, a.chosenSense].sort();
    const inPair = (id: string | null) => id !== null && pair.includes(id);
    return [{
      type: "pair", key: `p:${pair.join("+")}`, exercise: a.exercise, senses: new Set(pair),
      touches: (x) => inPair(x.senseId) && (x.hit || inPair(x.chosenSense)),
      blames: (x) => inPair(x.senseId) && inPair(x.chosenSense),
    }];
  }
  const same = (x: PastAnswer) => x.senseId === a.senseId && x.exercise === a.exercise;
  return [{ type: "word", key: `w:${a.exercise}:${a.senseId}`, exercise: a.exercise, senses: new Set([a.senseId]), touches: same, blames: (x) => same(x) && !x.chosenSense }];
}

/** Lo que se repite, de lo que más falla a lo que menos. `answers` en cualquier orden. */
export function findStruggles(answers: readonly PastAnswer[]): Struggle[] {
  const newest = [...answers].sort((a, b) => b.at.localeCompare(a.at));
  const groups = new Map<string, Group>();
  for (const a of newest) {
    for (const g of groupsOf(a)) {
      const known = groups.get(g.key);
      if (known) g.senses.forEach((s) => known.senses.add(s));
      else groups.set(g.key, g);
    }
  }
  const out: Struggle[] = [];
  for (const g of groups.values()) {
    const all = newest.filter(g.touches);
    const misses = all.filter((a) => !a.hit && g.blames(a));
    if (misses.length < STRUGGLE_MISSES || new Set(misses.map((a) => limaDay(a.at))).size < STRUGGLE_DAYS) continue;
    if (all.length >= RECOVERED_HITS && all.slice(0, RECOVERED_HITS).every((a) => a.hit)) continue;
    out.push({ type: g.type, key: g.key, exercise: g.exercise, senses: [...g.senses], tones: g.tones, point: g.point, misses: misses.length, attempts: all.length, lastAt: misses[0].at });
  }
  return out.sort((a, b) => b.misses - a.misses || b.misses / b.attempts - a.misses / a.attempts || b.lastAt.localeCompare(a.lastAt));
}
