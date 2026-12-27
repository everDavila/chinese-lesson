import level1 from "../../contenido/hsk3-level1.json" with { type: "json" };
import batches from "../../contenido/tandas-hsk1.json" with { type: "json" };

// En qué orden se estudian las palabras nuevas de un nivel. El temario oficial las da por orden
// alfabético de pinyin (爱, 八, 爸爸…): diez seguidas no forman ninguna frase. Las tandas de
// contenido/tandas-hsk1.json juntan palabras que se usan juntas. Solo HSK 1; los demás niveles siguen
// el temario. Cambia qué palabra nueva toca antes, no lo ya aprendido ni los repasos.

const LEVEL = 1;
const position = new Map(batches.tandas.flatMap((b) => b.palabras).map((hanzi, i) => [hanzi, i]));
/** Número oficial de la palabra (`word_levels.source_order`) → su puesto en el orden de estudio. */
const byOfficial = new Map(level1.words.flatMap((w) => { const at = position.get(w.hanzi); return at === undefined ? [] : [[w.sourceOrder, at] as const]; }));

export const isReordered = (level: number) => level === LEVEL;

/** Ordena filas de HSK 1; una palabra sin tanda va al final, en su orden oficial. */
export function inStudyOrder<T>(rows: readonly T[], official: (row: T) => number): T[] {
  const at = (row: T) => byOfficial.get(official(row)) ?? position.size + official(row);
  return [...rows].sort((a, b) => at(a) - at(b));
}
