import data from "../../contenido/gramatica-trazo-hsk1.json" with { type: "json" };
import points from "../../contenido/gramatica-hsk1-piloto.json" with { type: "json" };
import { shuffled } from "./pairing.ts";

// «Traza la pieza» (piloto en /lab/gramatica-trazo): una frase de HSK 1 con un
// hueco y el alumno escribe a mano, de memoria, la pieza del punto de gramática
// (没, 了, 吗…). Los trazos los valida Hanzi Writer (StrokeCells); aquí solo
// está el material y cómo se lee el resultado. Brief: BRIEF-GRAMATICA-NIVELES.md.
// Lógica pura.

export type TraceItemRaw = { id: string; point: string; zh: string; pinyin: string; es: string; hint: string; why: string };

/** Un texto con hueco: lo de antes, la pieza y lo de después. */
export type Gapped = { before: string; gap: string; after: string };

export type TraceItem = {
  id: string;
  point: { id: string; title: string };
  zh: Gapped;
  pinyin: Gapped;
  es: string;
  hint: string;
  why: string;
  /** Caracteres que se trazan, uno por casilla. */
  chars: string[];
};

const GAP = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/;
const HANZI = /^\p{Script=Han}+$/u;

/** Parte «antes[pieza]después». Devuelve null si no hay exactamente un hueco. */
export function parseGap(text: string): Gapped | null {
  const m = GAP.exec(text);
  return m ? { before: m[1], gap: m[2], after: m[3] } : null;
}

/** Cómo terminó una frase: sin fallos, con fallos o se le mostró la pieza. */
export type TraceOutcome = "clean" | "helped" | "shown";

export const traceOutcome = (mistakes: number, revealed: boolean): TraceOutcome =>
  revealed ? "shown" : mistakes > 0 ? "helped" : "clean";

/** La pista de gramática aparece desde este número de fallos (Hanzi Writer marca el trazo desde el 3.º). */
export const HINT_AFTER = 2;

const TITLES = new Map((points.points as { id: string; title: string }[]).map((p) => [p.id, p.title]));

/** Pasa el material a ítems listos; lanza si alguno está mal escrito (lo cubre la prueba). */
export function buildItems(raw: readonly TraceItemRaw[], titles: ReadonlyMap<string, string> = TITLES): TraceItem[] {
  return raw.map((r) => {
    const zh = parseGap(r.zh);
    const pinyin = parseGap(r.pinyin);
    const title = titles.get(r.point);
    if (!zh || !pinyin || !HANZI.test(zh.gap) || zh.gap.length > 2 || !title) throw new Error(`Ítem de trazo mal escrito: ${r.id}`);
    return { id: r.id, point: { id: r.point, title }, zh, pinyin, es: r.es, hint: r.hint, why: r.why, chars: [...zh.gap] };
  });
}

export const TRACE_ITEMS = buildItems(data.items);

/**
 * Una tanda de `n` frases mezcladas (como máximo las que hay), sin dos
 * seguidas del mismo punto cuando se puede.
 */
export function buildTraceSession(n: number, rng: () => number, items: readonly TraceItem[] = TRACE_ITEMS): TraceItem[] {
  const pool = shuffled(items, rng).slice(0, Math.max(0, n));
  const out: TraceItem[] = [];
  while (pool.length) {
    const last = out[out.length - 1]?.point.id;
    const i = pool.findIndex((it) => it.point.id !== last);
    out.push(pool.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out;
}
