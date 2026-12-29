// «Reconoce las palabras» (BRIEF-RECONOCE-LAS-PALABRAS.md): formato de contenido/cortes/*.json y corrección de los cortes.
// En `cuts`: «|» es un corte obligatorio; «~», uno que vale poner o no (去~了); sin marca, es una sola palabra.

/** `means`: qué significa cada pieza, sin los signos; si falta, sale de «Descompón». */
export type CutSentence = { id: string; level: number; cuts: string; hint: string; means?: string[] };
export type CutWord = { zh: string; pinyin: string; es: string };
/** La oración con lo que se muestra al corregir, tomado de su ejercicio de gramática. */
export type CutQuestion = { id: string; cuts: string; end: string; es: string; hint: string; words: CutWord[] };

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
export function buildCutQuestions(sentences: readonly CutSentence[], items: readonly GrammarItem[], explained: ReadonlyMap<string, readonly string[]> = new Map()): CutQuestion[] {
  const byId = new Map(items.map((i) => [i.id, i]));
  return sentences.map((s) => {
    const it = byId.get(s.id);
    if (!it?.pieces || it.pieces.join("") !== plainText(s.cuts)) throw new Error(`El corte de ${s.id} no corresponde a su oración.`);
    const means = s.means ?? explained.get(s.id) ?? [];
    const words = it.pieces.map((zh, i) => ({ zh, pinyin: it.pinyin?.[i] ?? "" })).filter((w) => !SIGN.test(w.zh));
    if (means.length !== words.length) throw new Error(`Los significados de ${s.id} no corresponden a sus palabras.`);
    return { id: s.id, cuts: s.cuts, end: it.end ?? "", es: it.es ?? "", hint: s.hint, words: words.map((w, i) => ({ ...w, es: means[i] })) };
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
  /** Bien, casi (un solo fallo) o mal (dos o más). */
  grade: "right" | "partial" | "wrong";
  /** Huecos obligatorios sin cortar. */
  missed: number[];
  /** Huecos cortados dentro de una palabra. */
  extra: number[];
  /** Pares que quedaron pegados: [«把», «草地»]. */
  glued: [string, string][];
  /** Palabras partidas, una vez cada una. */
  split: string[];
  /** Posición de las palabras de `words` que quedaron pegadas o partidas. */
  wrongWords: number[];
  /** Lo que se separó distinto de `words` y también vale: «来了» o «打 | 电话». */
  accepted: string[];
};

/** El título de la corrección dice qué pasó. Con «wrong» hay dos fallos o más: si son de un solo tipo, siempre es plural. */
export function cutTitle({ grade, missed, extra }: Pick<CutResult, "grade" | "missed" | "extra">): string {
  if (grade === "right") return "¡Muy bien!";
  if (grade === "partial") return "Casi: un solo fallo";
  if (!extra.length) return `Te faltaron ${missed.length} separaciones`;
  if (!missed.length) return `Separaste ${extra.length} de más`;
  return "No era así";
}

/** `words`: las palabras como se muestran al corregir, sin los signos. */
export function checkCuts(cuts: string, marked: ReadonlySet<number>, words: readonly string[] = []): CutResult {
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

  // A qué palabra mostrada pertenece cada carácter; los signos, a ninguna (-1).
  const owner: number[] = [];
  const pending = words.flatMap((w, i) => Array.from(w, () => i));
  for (const c of chars) owner.push(SIGN.test(c) ? -1 : (pending.shift() ?? -1));
  const wrongWords = [...new Set([...missed, ...extra].flatMap((i) => [owner[i], owner[i + 1]]))].sort((a, b) => a - b);

  const accepted: string[] = [];
  for (let from = 0; words.length && from < chars.length; ) {
    let to = from;
    while (to < gaps.length && !group(gaps[to])) to++;
    const inside = Array.from({ length: to - from }, (_, k) => from + k);
    const clean = !inside.some((i) => extra.includes(i)) && !missed.includes(from - 1) && !missed.includes(to);
    if (clean && inside.some((i) => marked.has(i) !== (owner[i] !== owner[i + 1]))) {
      accepted.push(inside.map((i) => chars[i] + (marked.has(i) ? " | " : "")).join("") + chars[to]);
    }
    from = to + 1;
  }
  const faults = missed.length + extra.length;
  return { ok: faults === 0, grade: faults === 0 ? "right" : faults === 1 ? "partial" : "wrong", missed, extra, glued, split, wrongWords, accepted };
}
