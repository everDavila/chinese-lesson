import hsk1 from "../../contenido/gramatica/hsk-1.json" with { type: "json" };
import hsk2 from "../../contenido/gramatica/hsk-2.json" with { type: "json" };
import hsk3 from "../../contenido/gramatica/hsk-3.json" with { type: "json" };
import { shuffled } from "./pairing.ts";

// Gramática por niveles (BRIEF-GRAMATICA-NIVELES.md): Ordena, Elige y Al revés desde HSK 1;
// Encuentra el error y Transforma desde HSK 2; Banco de palabras en HSK 3. Datos en
// contenido/gramatica/hsk-<n>.json. Lógica pura: tipos, escalera, armado de la tanda y corrección.
// Traza tiene su propio piloto (/lab/gramatica-trazo).

export type Trap = { piece: string; pinyin: string; why: string };
type Sentence = { pieces: string[]; pinyin: string[]; end: string; es: string };
type Base = Sentence & { id: string; status: "draft" | "reviewed"; why: string };
/** HSK 2 trae una trampa (`trap`); HSK 3, de 2 a 3 (`traps`). HSK 1, ninguna. */
type WithTraps = { trap?: Trap; traps?: Trap[] };
export type OrdenaItem = Base & WithTraps & { type: "ordena"; answers: string[][] };
export type EligeItem = Base & { type: "elige"; gap: number; wrong: Trap };
export type AlRevesItem = Base & { type: "al-reves"; options: { es: string; ok?: boolean; why?: string }[] };
/** `pieces` es la frase correcta. `swap` cambia la pieza en `index`; `extra` mete `piece` antes de `index`. */
export type ErrorItem = Base & { type: "error"; error: { kind: "swap" | "extra"; index: number; piece: string; pinyin: string; why: string } };
export type TransformaItem = Base & WithTraps & { type: "transforma"; from: Sentence; task: string; answers: string[][] };
type TrazaItem = Base & { type: "traza"; gap: number; hint: string };
/** Ejercicios de una frase (los que tienen «Descompón» y botón de oír). */
export type GrammarItem = OrdenaItem | EligeItem | AlRevesItem | ErrorItem | TransformaItem;
export type BancoSentence = Sentence & { gap: number };
export type BancoItem = { id: string; type: "banco"; status: "draft" | "reviewed"; es: string; why: string; sentences: BancoSentence[]; bank: { piece: string; pinyin: string; why?: string }[] };
export type PracticeItem = GrammarItem | BancoItem;
export type GrammarType = PracticeItem["type"];
export type GrammarPoint = { id: string; title: string; explanation: string };
/** Un ejercicio de la tanda, con su punto de gramática y su nivel. */
export type Question = { item: PracticeItem; point: GrammarPoint; level: Level };

export const LEVELS = [1, 2, 3] as const;
export type Level = (typeof LEVELS)[number];
/** Niveles con contenido (aunque sea en borrador). */
export const AVAILABLE_LEVELS: readonly Level[] = [1, 2, 3];
export const TYPE_LABEL: Record<GrammarType, string> = {
  ordena: "Ordena",
  elige: "Elige",
  "al-reves": "Al revés",
  error: "Encuentra el error",
  transforma: "Transforma",
  banco: "Banco de palabras",
};

/** La escalera del brief: qué cambia de un nivel a otro. */
export const LADDER: Record<Level, { types: readonly GrammarType[]; trapsHint: string | null; pinyin: boolean; rule: boolean }> = {
  1: { types: ["ordena", "elige", "al-reves"], trapsHint: null, pinyin: true, rule: true },
  2: { types: ["ordena", "elige", "al-reves", "error", "transforma"], trapsHint: "Sobra 1 ficha", pinyin: true, rule: true },
  3: { types: ["ordena", "elige", "al-reves", "error", "transforma", "banco"], trapsHint: "Algunas fichas sobran", pinyin: false, rule: false },
};

type RawPoint = GrammarPoint & { items: (PracticeItem | TrazaItem)[] };
const raw = (d: unknown) => (d as { points: RawPoint[] }).points;
const RAW: Record<Level, RawPoint[]> = { 1: raw(hsk1), 2: raw(hsk2), 3: raw(hsk3) };

export function pointsOf(level: Level): GrammarPoint[] {
  return RAW[level].map(({ id, title, explanation }) => ({ id, title, explanation }));
}

/** Ejercicios de un nivel (sin Traza). `reviewedOnly` para lo que llega al alumno; en /lab va todo. */
export function questionsOf(level: Level, { point, reviewedOnly = false }: { point?: string; reviewedOnly?: boolean } = {}): Question[] {
  const types = LADDER[level].types;
  return RAW[level].flatMap((p) =>
    point && p.id !== point
      ? []
      : p.items
          .filter((i): i is PracticeItem => i.type !== "traza" && types.includes(i.type) && (!reviewedOnly || i.status === "reviewed"))
          .map((item) => ({ item, point: { id: p.id, title: p.title, explanation: p.explanation }, level })),
  );
}

/**
 * Tanda de `n` ejercicios al azar. Con todos los puntos, evita el mismo punto dos veces
 * seguidas; con un solo punto, evita el mismo tipo dos veces seguidas cuando se puede.
 */
export function buildSession(pool: readonly Question[], n: number, rng: () => number): Question[] {
  const picked = shuffled(pool, rng).slice(0, n);
  const same = (a: Question, b: Question) => (new Set(pool.map((q) => q.point.id)).size > 1 ? a.point.id === b.point.id : a.item.type === b.item.type);
  const out: Question[] = [];
  const rest = [...picked];
  while (rest.length) {
    const prev = out[out.length - 1];
    const k = prev ? rest.findIndex((q) => !same(q, prev)) : 0;
    out.push(rest.splice(k === -1 ? 0 : k, 1)[0]);
  }
  return out;
}

const joined = (s: Sentence) => s.pieces.join("") + s.end;
/** La frase en chino, con el signo final; el Banco junta sus tres frases. */
export const sentenceOf = (item: PracticeItem | Sentence): string => ("type" in item && item.type === "banco" ? item.sentences.map(joined).join("") : joined(item as Sentence));
/** El pinyin de la frase, con la coma pegada a la palabra anterior. */
export const pinyinOf = (pinyin: readonly string[]) => pinyin.join(" ").replace(/ ,/g, ",");

/** Las fichas que sobran a propósito (ninguna en HSK 1). */
export const trapsOf = (item: OrdenaItem | TransformaItem): Trap[] => item.traps ?? (item.trap ? [item.trap] : []);

export type OrdenaCheck = {
  ok: boolean;
  /** El orden válido más parecido al del alumno (el que se muestra en «Era así»). */
  answer: string[];
  /** Por posición del alumno: si esa pieza está donde va en `answer`. */
  fits: boolean[];
  /** Las trampas que el alumno puso. */
  usedTraps: Trap[];
  /** Las piezas de `answer` que dejó fuera. */
  missing: string[];
};

/** Corrige Ordena y Transforma: vale cualquiera de los órdenes aceptados; las trampas se quedan fuera. */
export function checkOrdena(placed: readonly string[], answers: readonly (readonly string[])[], traps: readonly Trap[] = []): OrdenaCheck {
  const score = (a: readonly string[]) => a.filter((p, i) => placed[i] === p).length;
  const exact = answers.find((a) => a.length === placed.length && a.every((p, i) => placed[i] === p));
  const answer = [...(exact ?? answers.reduce((best, a) => (score(a) > score(best) ? a : best), answers[0]))];
  const usedTraps = traps.filter((t) => placed.includes(t.piece) && !answer.includes(t.piece));
  const left = [...placed];
  const missing = answer.filter((p) => {
    const k = left.indexOf(p);
    if (k === -1) return true;
    left.splice(k, 1);
    return false;
  });
  return { ok: !!exact, answer, fits: placed.map((p, i) => answer[i] === p), usedTraps, missing };
}

/** Las dos opciones de Elige (la buena y la mala), en orden al azar. */
export function eligeOptions(item: EligeItem, rng: () => number): { piece: string; pinyin: string; ok: boolean }[] {
  return shuffled(
    [
      { piece: item.pieces[item.gap], pinyin: item.pinyin[item.gap], ok: true },
      { piece: item.wrong.piece, pinyin: item.wrong.pinyin, ok: false },
    ],
    rng,
  );
}

/** La frase de Encuentra el error tal como se muestra: con la pieza mal o de más en `error.index`. */
export function errorSentence(item: ErrorItem): { pieces: string[]; pinyin: string[]; wrongAt: number } {
  const { kind, index, piece, pinyin } = item.error;
  const pieces = [...item.pieces];
  const py = [...item.pinyin];
  if (kind === "swap") {
    pieces[index] = piece;
    py[index] = pinyin;
  } else {
    pieces.splice(index, 0, piece);
    py.splice(index, 0, pinyin);
  }
  return { pieces, pinyin: py, wrongAt: index };
}

export type BancoCheck = { ok: boolean; perGap: { chosen: string | null; answer: string; ok: boolean; why: string | null }[] };

/** Corrige el Banco: cada hueco con su palabra. El porqué sale de la palabra que sobra o de la frase donde iba. */
export function checkBanco(item: BancoItem, chosen: readonly (string | null)[]): BancoCheck {
  const answers = item.sentences.map((s) => s.pieces[s.gap]);
  const perGap = answers.map((answer, i) => {
    const c = chosen[i] ?? null;
    const ok = c === answer;
    let why: string | null = null;
    if (!ok && c) {
      const extra = item.bank.find((b) => b.piece === c && b.why);
      const home = answers.indexOf(c);
      why = extra?.why ?? (home !== -1 ? `«${c}» va en la frase ${home + 1}.` : null);
    }
    return { chosen: c, answer, ok, why };
  });
  return { ok: perGap.every((g) => g.ok), perGap };
}
