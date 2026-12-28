// «Mis errores»: una práctica de 10 preguntas armada con lo que el alumno falla, cada error con el
// ejercicio que lo trabaja. Lógica pura, sin IA; lo que «te cuesta» lo decide answer-memory.ts.
//
// - Dos palabras que confunde: Elegir (o Escuchar, si las confundió al oír) con la otra SIEMPRE entre
//   las opciones, primero una y, más adelante, la otra.
// - Dos tonos que cruza: Tonos con las palabras en que los cruzó.
// - Una palabra suelta: Escuchar si falló al oír o leer; Elegir en lo demás.
// - Un punto de gramática: consignas de ese punto.
// Los fallos de «Corregir mi chino» entran solo por su punto de gramática, y solo si Gramática lo
// practica: de una frase entera no se sabe qué palabra costó, y aquí no se escriben frases para la IA.
// Lo demás se ve en «Lo que te cuesta», que lleva a «Corregir mi chino».
// La gramática de «Clase de hoy» usa otros ejercicios (xiang-yao-ordena-1) que aquí no se practican:
// sus fallos también entran por el punto, y se cierran acertando ese punto.
//
// Si lo que «te cuesta» no llena la tanda, entra lo último que falló y aún no acertó después.
import { findStruggles, grammarPoint, type AnswerExercise, type PastAnswer, type Struggle } from "./answer-memory.ts";
import { PRACTICABLE_POINTS } from "./grammar-points.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin, toneless } from "./pinyin.ts";

export const MISTAKES_SIZE = 10;

/** Por qué entra una pregunta: se muestra al final, junto a cómo salió. */
export type MistakeReason = "pair" | "tones" | "word" | "grammar";

export type MistakeStep =
  | { kind: "choose" | "listen"; senseId: string; /** La palabra con la que la confunde: siempre es una opción. */ rival?: string; reason: MistakeReason }
  | { kind: "tones"; senseId: string; tones?: [number, number]; reason: "tones" }
  | { kind: "grammar"; point: string; /** La consigna que falló, si se sabe. */ item?: string; reason: "grammar" };

/** Confusiones que nacen del oído o de la lectura: se practican oyendo. */
const BY_EAR: readonly AnswerExercise[] = ["escuchar", "sonidos", "pinyin"];
const wordKind = (exercise: AnswerExercise) => (BY_EAR.includes(exercise) ? "listen" : "choose");

/** Ejercicio de gramática de «Clase de hoy» (contenido/gramatica/), que Gramática no tiene. */
const isClassItem = (item: string | null) => item !== null && /-(ordena|elige|al-reves|traza)-\d+$/.test(item);

const stepKey = (s: MistakeStep) => (s.kind === "grammar" ? `g:${s.item ?? s.point}` : `${s.kind}:${s.senseId}`);

/** Las preguntas de algo que «te cuesta», en el orden en que conviene verlas. */
function stepsOf(s: Struggle): MistakeStep[] {
  if (s.type === "grammar") return !s.point || !PRACTICABLE_POINTS.has(s.point) ? [] : [{ kind: "grammar", point: s.point, reason: "grammar" }, { kind: "grammar", point: s.point, reason: "grammar" }];
  if (s.type === "tones") return s.senses.slice(0, 2).map((senseId) => ({ kind: "tones", senseId, tones: s.tones, reason: "tones" }));
  if (s.type === "pair" && s.senses.length === 2) {
    const [a, b] = s.senses;
    const kind = wordKind(s.exercise);
    return [{ kind, senseId: a, rival: b, reason: "pair" }, { kind, senseId: b, rival: a, reason: "pair" }];
  }
  if (s.type === "word" && s.senses[0]) return [{ kind: s.exercise === "tonos" ? "tones" : wordKind(s.exercise), senseId: s.senses[0], reason: s.exercise === "tonos" ? "tones" : "word" } as MistakeStep];
  return [];
}

/** La pregunta de un fallo suelto (aún no se repite lo bastante para «te cuesta»). */
function stepOfMiss(a: PastAnswer): MistakeStep | null {
  if (a.exercise === "gramatica" && a.item && isClassItem(a.item)) return PRACTICABLE_POINTS.has(grammarPoint(a.item)) ? { kind: "grammar", point: grammarPoint(a.item), reason: "grammar" } : null;
  if (a.exercise === "gramatica") return a.item ? { kind: "grammar", point: grammarPoint(a.item), item: a.item, reason: "grammar" } : null;
  if (a.exercise === "corregir") return a.item && PRACTICABLE_POINTS.has(a.item) ? { kind: "grammar", point: a.item, reason: "grammar" } : null;
  if (!a.senseId) return null;
  if (a.exercise === "tonos") return { kind: "tones", senseId: a.senseId, reason: "tones" };
  const rival = a.chosenSense && a.chosenSense !== a.senseId ? a.chosenSense : undefined;
  return { kind: wordKind(a.exercise), senseId: a.senseId, rival, reason: rival ? "pair" : "word" };
}

/** Lo que falló y no volvió a acertar después en el mismo ejercicio, de lo más nuevo a lo más viejo. Un fallo de «Corregir mi chino» o de la gramática de la clase se cierra también acertando ese punto en Gramática. */
export function openMisses(answers: readonly PastAnswer[]): PastAnswer[] {
  const newest = [...answers].sort((a, b) => b.at.localeCompare(a.at));
  const seen = new Set<string>();
  const out: PastAnswer[] = [];
  for (const a of newest) {
    const point = a.item && grammarPoint(a.item);
    if (a.exercise === "gramatica" && a.hit) seen.add(`punto:${point}`);
    // Sin punto no hay nada que cerrar ni que practicar.
    const key = a.exercise === "corregir" || isClassItem(a.item) ? `punto:${point}` : `${a.exercise}:${a.senseId ?? a.item}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!a.hit) out.push(a);
  }
  return out;
}

/**
 * La tanda: primero lo que «te cuesta», luego lo que falló hace poco. Se reparte por turnos (la
 * primera pregunta de cada cosa, luego la segunda), así las dos palabras de un par no salen seguidas.
 */
export function planMistakes(answers: readonly PastAnswer[], size = MISTAKES_SIZE): MistakeStep[] {
  const groups = [...findStruggles(answers).map(stepsOf), ...openMisses(answers).flatMap((a) => { const s = stepOfMiss(a); return s ? [[s]] : []; })];
  const out: MistakeStep[] = [];
  const keys = new Set<string>();
  for (let round = 0; out.length < size && groups.some((g) => g.length > round); round++) {
    for (const g of groups) {
      const s = g[round];
      if (!s || out.length >= size) continue;
      // Dos consignas de un mismo punto son dos preguntas distintas: se numeran.
      const key = s.kind === "grammar" && !s.item ? `g:${s.point}#${round}` : stepKey(s);
      if (keys.has(key)) continue;
      keys.add(key);
      out.push(s);
    }
  }
  return out;
}

/** Las palabras que hacen falta: las preguntadas y sus rivales. */
export const planSenses = (steps: readonly MistakeStep[]) => [...new Set(steps.flatMap((s) => (s.kind === "grammar" ? [] : s.kind === "tones" || !s.rival ? [s.senseId] : [s.senseId, s.rival])))];

// ── Preguntas con rival ────────────────────────────────────────────────

export type MistakeCard = { id: string; hanzi: string; pinyin: string; meaning: string };
export type MistakeQuestion = { card: MistakeCard; options: MistakeCard[] };

const OPTIONS = 3;
const sound = (pinyin: string) => splitPinyin(pinyin).map(toneless).join("");
const words = (m: string) => new Set(m.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2));
const overlaps = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase() || [...words(a)].some((w) => words(b).has(w));

/**
 * Una pregunta de Elegir o Escuchar con el rival entre las opciones. El resto sale de `pool` sin
 * repetir hanzi ni significado (y, al oír, sin sonar igual): el único parecido a propósito es el rival.
 * null si no hay con qué armar al menos dos opciones.
 */
export function rivalQuestion(card: MistakeCard, rival: MistakeCard | undefined, pool: readonly MistakeCard[], byEar: boolean, rng: () => number): MistakeQuestion | null {
  // Cada opción tiene que ser incorrecta sin discusión frente a todas las demás: si 他们 y 它们 dicen
  // «ellos» (o, al oír, suenan idénticos), la otra también sería respuesta buena. El rival puede
  // diferir solo en el tono (买/卖: ese es el error que se practica); el relleno, ni eso.
  const distinct = (c: MistakeCard, t: MistakeCard) => t.hanzi !== c.hanzi && t.id !== c.id && !overlaps(c.meaning, t.meaning);
  const fits = (c: MistakeCard, taken: MistakeCard[]) => taken.every((t) => distinct(c, t) && (!byEar || sound(c.pinyin) !== sound(t.pinyin)));
  const options: MistakeCard[] = [card];
  if (rival && distinct(rival, card) && !(byEar && rival.pinyin.normalize("NFC") === card.pinyin.normalize("NFC"))) options.push(rival);
  for (const c of shuffled(pool, rng)) {
    if (options.length >= OPTIONS) break;
    if (fits(c, options)) options.push(c);
  }
  return options.length < 2 ? null : { card, options: shuffled(options, rng) };
}
