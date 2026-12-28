// «Corta la frase» (BRIEF-CORTA-LA-FRASE.md): formato de contenido/cortes/*.json y corrección de los cortes.
// En `cuts`: «|» es un corte obligatorio; «~», uno que vale poner o no (去~了); sin marca, es una sola palabra.

export type CutSentence = { id: string; level: number; cuts: string };
/** La oración con lo que se muestra al corregir, tomado de su ejercicio de gramática. */
export type CutQuestion = { id: string; cuts: string; end: string; pinyin: string; es: string };

type GrammarItem = { id: string; pieces?: string[]; pinyin?: string[]; end?: string; es?: string };

const SIGN = /[，。？！、；：]/;
export type Gap = "must" | "may" | "never" | "sign";

export const plainText = (cuts: string) => cuts.replace(/[|~]/g, "");

/** Los caracteres y lo que hay detrás de cada uno, menos el último. Junto a un signo no se corta. */
export function parseCuts(cuts: string): { chars: string[]; gaps: Gap[] } {
  const chars: string[] = [];
  const gaps: Gap[] = [];
  for (const c of cuts) {
    if (c === "|" || c === "~") gaps[gaps.length - 1] = c === "|" ? "must" : "may";
    else {
      if (chars.length && (SIGN.test(c) || SIGN.test(chars[chars.length - 1]))) gaps[gaps.length - 1] = "sign";
      chars.push(c);
      gaps.push("never");
    }
  }
  gaps.pop();
  return { chars, gaps };
}

/** Une los cortes de un nivel con las oraciones de gramática de ese nivel (los id se repiten entre niveles). Si una oración cambió y su corte no, falla: hay que rehacerlo. */
export function buildCutQuestions(sentences: readonly CutSentence[], items: readonly GrammarItem[]): CutQuestion[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return sentences.map((s) => {
    const it = byId.get(s.id);
    if (!it?.pieces || it.pieces.join("") !== plainText(s.cuts)) throw new Error(`El corte de ${s.id} no corresponde a su oración.`);
    return { id: s.id, cuts: s.cuts, end: it.end ?? "", pinyin: (it.pinyin ?? []).filter((p) => p && !SIGN.test(p) && p !== ",").join(" "), es: it.es ?? "" };
  });
}

/** El trozo que rodea el hueco `at`, entre los límites que cumplen `isEdge`: de qué carácter a cuál. */
function around(gaps: readonly Gap[], at: number, isEdge: (g: Gap) => boolean): [number, number] {
  let from = at;
  while (from > 0 && !isEdge(gaps[from - 1])) from--;
  let to = at + 1;
  while (to < gaps.length && !isEdge(gaps[to])) to++;
  return [from, to];
}

export type CutResult = {
  ok: boolean;
  /** Huecos obligatorios sin cortar. */
  missed: number[];
  /** Huecos cortados dentro de una palabra. */
  extra: number[];
  /** Pares que quedaron pegados: [«把», «草地»]. */
  glued: [string, string][];
  /** Palabras partidas, una vez cada una. */
  split: string[];
};

export function checkCuts(cuts: string, marked: ReadonlySet<number>): CutResult {
  const { chars, gaps } = parseCuts(cuts);
  const at = (want: (g: Gap, i: number) => boolean) => gaps.flatMap((g, i) => (want(g, i) ? [i] : []));
  const missed = at((g, i) => g === "must" && !marked.has(i));
  const extra = at((g, i) => g === "never" && marked.has(i));
  const text = (from: number, to: number) => chars.slice(from, to + 1).join("");
  const word = (g: Gap) => g !== "never";
  const group = (g: Gap) => g === "must" || g === "sign";
  const glued = missed.map((i): [string, string] => {
    const [from, to] = around(gaps, i, group);
    return [text(from, i), text(i + 1, to)];
  });
  const split = [...new Set(extra.map((i) => text(...around(gaps, i, word))))];
  return { ok: !missed.length && !extra.length, missed, extra, glued, split };
}

/** La oración en grupos, por sus cortes obligatorios. */
export const shownCuts = (cuts: string) => cuts.replace(/~/g, "").split("|");
