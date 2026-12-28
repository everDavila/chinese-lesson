import { overlaps } from "./choose.ts";
import { sound } from "./listening.ts";
import { shuffled } from "./pairing.ts";

// «Prueba de nivel» (BRIEF-PRUEBA-DE-NIVEL.md), piloto en /lab/prueba-de-nivel. Lógica pura: arma las
// preguntas de cada ronda y decide, con las respuestas dadas, qué toca después y dónde empieza el alumno.
//
// Escalera de 6 peldaños: HSK 1, 2 y 3, con dos rondas de 6 preguntas por nivel. En la primera ronda, 5 o 6
// aciertos sube y 0 o 1 para; en el medio se juega la segunda y decide el total (9 de 12 sube). Se corta
// antes en cuanto el resultado de la ronda ya no puede cambiar. «No lo sé» cuenta como fallo.

export const PLACEMENT_LEVELS = [1, 2, 3] as const;
export type PlacementLevel = (typeof PLACEMENT_LEVELS)[number];
export type PlacementSkill = "lee" | "oye";

export type PlacementWord = { hanzi: string; pinyin: string; meaning: string; level: PlacementLevel; pos: string | null };

export type PlacementQuestion = {
  /** Único en toda la prueba: nivel, ronda y posición. */
  id: string;
  level: PlacementLevel;
  round: 1 | 2;
  skill: PlacementSkill;
  word: { hanzi: string; pinyin: string; meaning: string };
  /** «lee»: significados; «oye»: hanzi. Barajadas; incluyen la respuesta. */
  options: string[];
  answer: string;
};

export type PlacementBank = Record<PlacementLevel, [PlacementQuestion[], PlacementQuestion[]]>;

export const ROUND_SIZE = 6;
export const OPTION_COUNT = 4;
/** Qué se pregunta en cada posición de la ronda: 4 de leer y 2 de escuchar, mezcladas. */
export const ROUND_SKILLS: readonly PlacementSkill[] = ["lee", "lee", "oye", "lee", "oye", "lee"];
/** Primera ronda: con tantos aciertos sube; con tan pocos o menos, para. */
export const ROUND1_PASS = 5;
export const ROUND1_FAIL = 1;
/** Con las dos rondas: aciertos de 12 para subir. */
export const BOTH_PASS = 9;

/** La clase de palabra, para que los distractores se parezcan a la respuesta («形、名» → «形»). */
const posOf = (w: PlacementWord) => w.pos?.trim().charAt(0) || "";

/** Las acepciones primero de la misma clase de palabra; el resto, detrás, por si no alcanzan. */
function bySimilar(pool: readonly PlacementWord[], rng: () => number, prefer: (w: PlacementWord) => boolean) {
  const mixed = shuffled(pool, rng);
  return [...mixed.filter(prefer), ...mixed.filter((w) => !prefer(w))];
}

function readQuestion(word: PlacementWord, pool: readonly PlacementWord[], rng: () => number) {
  const picked: PlacementWord[] = [];
  for (const w of bySimilar(pool, rng, (w) => posOf(w) === posOf(word))) {
    if (picked.length === OPTION_COUNT - 1) break;
    if (w.hanzi === word.hanzi || overlaps(w.meaning, word.meaning) || picked.some((p) => overlaps(p.meaning, w.meaning))) continue;
    picked.push(w);
  }
  return picked.length < OPTION_COUNT - 1 ? null : { options: shuffled([word, ...picked], rng).map((w) => w.meaning), answer: word.meaning };
}

function listenQuestion(word: PlacementWord, pool: readonly PlacementWord[], rng: () => number) {
  const target = sound(word.pinyin);
  const picked: PlacementWord[] = [];
  // Mismo largo primero: si solo una opción tiene dos caracteres, se adivina sin oír.
  for (const w of bySimilar(pool, rng, (w) => [...w.hanzi].length === [...word.hanzi].length)) {
    if (picked.length === OPTION_COUNT - 1) break;
    if (w.hanzi === word.hanzi || sound(w.pinyin) === target || picked.some((p) => p.hanzi === w.hanzi || sound(p.pinyin) === sound(w.pinyin))) continue;
    picked.push(w);
  }
  return picked.length < OPTION_COUNT - 1 ? null : { options: shuffled([word, ...picked], rng).map((w) => w.hanzi), answer: word.hanzi };
}

/** Las palabras que sirven: con significado y pinyin, sin hanzi repetido dentro del nivel. */
function usable(words: readonly PlacementWord[], level: PlacementLevel) {
  const seen = new Set<string>();
  return words.filter((w) => {
    if (w.level !== level || !w.meaning.trim() || !w.pinyin.trim() || seen.has(w.hanzi)) return false;
    seen.add(w.hanzi);
    return true;
  });
}

/**
 * Las dos rondas de cada nivel, con palabras al azar del nivel y sin repetir ninguna en toda la prueba.
 * Los distractores salen del mismo nivel. Lanza un error si un nivel no alcanza para 12 preguntas.
 */
export function buildBank(words: readonly PlacementWord[], rng: () => number): PlacementBank {
  const bank = {} as PlacementBank;
  for (const level of PLACEMENT_LEVELS) {
    const pool = usable(words, level);
    const queue = shuffled(pool, rng);
    const rounds: PlacementQuestion[][] = [[], []];
    for (const round of [1, 2] as const) {
      for (const [index, skill] of ROUND_SKILLS.entries()) {
        let made: PlacementQuestion | null = null;
        while (!made && queue.length) {
          const word = queue.shift()!;
          const q = skill === "lee" ? readQuestion(word, pool, rng) : listenQuestion(word, pool, rng);
          if (q) made = { id: `${level}-${round}-${index}`, level, round, skill, word: { hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning }, ...q };
        }
        if (!made) throw new Error(`Prueba de nivel: HSK ${level} no alcanza para armar sus rondas`);
        rounds[round - 1].push(made);
      }
    }
    bank[level] = [rounds[0], rounds[1]];
  }
  return bank;
}

export type PlacementAnswer = {
  id: string;
  level: PlacementLevel;
  round: 1 | 2;
  skill: PlacementSkill;
  hit: boolean;
  /** La opción tocada; null si fue «No lo sé». */
  chosen: string | null;
};

export type PlacementStep =
  | { kind: "ask"; level: PlacementLevel; round: 1 | 2; index: number }
  /** start: dónde empieza. passed: el nivel más alto aprobado (0 si ninguno). */
  | { kind: "done"; start: PlacementLevel; passed: 0 | PlacementLevel };

const hitsOf = (answers: readonly PlacementAnswer[]) => answers.filter((a) => a.hit).length;

type Verdict = "pass" | "fail" | "round2" | "open";

/** Cómo va la primera ronda: decidida en cuanto lo que falta ya no puede cambiar el resultado. */
function round1Verdict(answers: readonly PlacementAnswer[]): Verdict {
  const hits = hitsOf(answers);
  const left = ROUND_SIZE - answers.length;
  if (hits >= ROUND1_PASS) return "pass";
  if (hits + left <= ROUND1_FAIL) return "fail";
  if (left === 0) return "round2";
  return "open";
}

/** Cómo va el nivel con las dos rondas (12 preguntas). */
function bothVerdict(answers: readonly PlacementAnswer[]): Verdict {
  const hits = hitsOf(answers);
  const left = ROUND_SIZE * 2 - answers.length;
  if (hits >= BOTH_PASS) return "pass";
  if (hits + left < BOTH_PASS) return "fail";
  return "open";
}

/** Qué toca después, con las respuestas dadas hasta ahora (en orden). */
export function nextStep(answers: readonly PlacementAnswer[]): PlacementStep {
  let passed: 0 | PlacementLevel = 0;
  for (const level of PLACEMENT_LEVELS) {
    const mine = answers.filter((a) => a.level === level);
    const r1 = mine.filter((a) => a.round === 1);
    let verdict = round1Verdict(r1);
    if (verdict === "open") return { kind: "ask", level, round: 1, index: r1.length };
    if (verdict === "round2") {
      verdict = bothVerdict(mine);
      if (verdict === "open") return { kind: "ask", level, round: 2, index: mine.length - r1.length };
    }
    if (verdict === "fail") return { kind: "done", start: level, passed };
    passed = level;
  }
  return { kind: "done", start: 3, passed };
}

export type Tally = { hits: number; total: number };

export type PlacementSummary = {
  start: PlacementLevel;
  passed: 0 | PlacementLevel;
  /** Solo los niveles a los que llegó. */
  levels: (Tally & { level: PlacementLevel })[];
  skills: Record<PlacementSkill, Tally>;
  /** true si oye claramente peor de lo que lee (con al menos 3 preguntas de cada una). */
  listensWorse: boolean;
  /** Lo fallado, en el orden en que salió, con lo que eligió. */
  missed: { question: PlacementQuestion; chosen: string | null }[];
  asked: number;
};

const tally = (answers: readonly PlacementAnswer[]): Tally => ({ hits: hitsOf(answers), total: answers.length });

/** El resultado de una prueba terminada. Las respuestas cuyo id no esté en el banco se ignoran. */
export function summarize(answers: readonly PlacementAnswer[], bank: PlacementBank): PlacementSummary {
  const byId = new Map(PLACEMENT_LEVELS.flatMap((l) => bank[l].flat()).map((q) => [q.id, q]));
  const valid = answers.filter((a) => byId.has(a.id));
  const step = nextStep(valid);
  const done = step.kind === "done" ? step : { start: 1 as PlacementLevel, passed: 0 as const };
  const skills = { lee: tally(valid.filter((a) => a.skill === "lee")), oye: tally(valid.filter((a) => a.skill === "oye")) };
  const rate = (t: Tally) => (t.total ? t.hits / t.total : 0);
  return {
    start: done.start,
    passed: done.passed,
    levels: PLACEMENT_LEVELS.map((level) => ({ level, ...tally(valid.filter((a) => a.level === level)) })).filter((l) => l.total > 0),
    skills,
    listensWorse: skills.oye.total >= 3 && skills.lee.total >= 3 && rate(skills.oye) < rate(skills.lee) - 0.2,
    missed: valid.filter((a) => !a.hit).map((a) => ({ question: byId.get(a.id)!, chosen: a.chosen })),
    asked: valid.length,
  };
}

/** La frase de arriba del resultado. */
export function verdictText(s: Pick<PlacementSummary, "start" | "passed">): string {
  if (s.passed === 0) return "Todavía no tienes HSK 1: empiezas por el principio.";
  if (s.passed === 3) return "Pasaste los tres niveles. Renshi llega hasta HSK 3: empiezas ahí, con repaso.";
  return `HSK ${s.passed} lo tienes. Sigue HSK ${s.start}.`;
}

type ListWord = { sourceOrder: number; hanzi: string; pinyin: string; partOfSpeech: string | null };
type ListMeaning = { sourceOrder: number; hanzi: string; meaningEs: string };

/** Junta la lista oficial de un nivel con sus significados (por orden y hanzi). Sin significado, se omite. */
export function wordsFromLists(level: PlacementLevel, words: readonly ListWord[], meanings: readonly ListMeaning[]): PlacementWord[] {
  const meaningOf = new Map(meanings.map((m) => [`${m.sourceOrder}|${m.hanzi}`, m.meaningEs]));
  return words.flatMap((w) => {
    const meaning = meaningOf.get(`${w.sourceOrder}|${w.hanzi}`)?.trim();
    return meaning ? [{ hanzi: w.hanzi, pinyin: w.pinyin, meaning, level, pos: w.partOfSpeech }] : [];
  });
}
