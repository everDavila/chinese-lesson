import level1 from "../../contenido/hsk3-level1.json" with { type: "json" };
import batches1 from "../../contenido/tandas-hsk1.json" with { type: "json" };
import batches2 from "../../contenido/tandas-hsk2.json" with { type: "json" };
import batches3 from "../../contenido/tandas-hsk3.json" with { type: "json" };

// En qué orden se estudian las palabras nuevas de un nivel. El temario oficial las da por orden
// alfabético de pinyin (爱, 八, 爸爸…): diez seguidas no forman ninguna frase. Las tandas de
// contenido/tandas-hsk{1,2,3}.json juntan palabras que se usan juntas; los demás niveles siguen el
// temario. Cambia qué palabra nueva toca antes, no lo ya aprendido ni los repasos.

const official1 = new Map(level1.words.map((w) => [w.hanzi, w.sourceOrder]));
/**
 * Nivel → números oficiales (`word_levels.source_order`) en orden de estudio. HSK 1 se escribe por palabra;
 * HSK 2 y 3, por número, porque 过, 花 y 得 están dos veces con sentidos distintos.
 */
const ORDER: ReadonlyMap<number, readonly number[]> = new Map([
  [1, batches1.tandas.flatMap((b) => b.palabras).flatMap((hanzi) => official1.get(hanzi) ?? [])],
  [2, batches2.tandas.flatMap((b) => b.palabras.map((p) => p.orden))],
  [3, batches3.tandas.flatMap((b) => b.palabras.map((p) => p.orden))],
]);
/** El número oficial no se repite entre niveles (HSK 1: 1–300; HSK 2: 301–500; HSK 3: 501–1000), así que basta un índice. */
const position = new Map([...ORDER.values()].flat().map((official, i) => [official, i]));

export type Batch = { level: number; /** Desde 1. */ number: number; title: string };
const batchByOfficial = new Map<number, Batch>([
  ...batches1.tandas.flatMap((b, i) => b.palabras.flatMap((hanzi) => official1.get(hanzi) ?? []).map((o) => [o, { level: 1, number: i + 1, title: b.titulo }] as const)),
  ...batches2.tandas.flatMap((b, i) => b.palabras.map((p) => [p.orden, { level: 2, number: i + 1, title: b.titulo }] as const)),
  ...batches3.tandas.flatMap((b, i) => b.palabras.map((p) => [p.orden, { level: 3, number: i + 1, title: b.titulo }] as const)),
]);
/** La tanda de una palabra, por su número oficial; undefined si su nivel no tiene tandas. */
export const batchOf = (official: number): Batch | undefined => batchByOfficial.get(official);

export const isReordered = (level: number) => ORDER.has(level);

/** Ordena filas de un nivel con tandas; una palabra sin tanda va al final, en su orden oficial. */
export function inStudyOrder<T>(rows: readonly T[], official: (row: T) => number): T[] {
  const at = (row: T) => position.get(official(row)) ?? position.size + official(row);
  return [...rows].sort((a, b) => at(a) - at(b));
}
