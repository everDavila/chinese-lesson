import "server-only";

import level1 from "../../contenido/hsk3-level1.json";
import level2 from "../../contenido/hsk3-level2.json";
import level3 from "../../contenido/hsk3-level3.json";
import meanings1 from "../../contenido/significados-hsk1-sin-curar.json";
import meanings2 from "../../contenido/significados-hsk2-sin-curar.json";
import meanings3 from "../../contenido/significados-hsk3-sin-curar.json";
import examples1 from "../../contenido/ejemplos-hsk1-curados-codex.json";
import examples2 from "../../contenido/ejemplos-hsk2-curados-codex.json";
import examples3 from "../../contenido/ejemplos-hsk3-curados-codex.json";
import type { AskedWord } from "./word-question";

// Las 1000 palabras de HSK 1–3 por su número en el temario. Va por número y no por hanzi: 过去 (ir) y
// 过去 (el pasado) son dos fichas. El servidor arma con esto lo que ve la IA, nunca con lo que mande el navegador.

let words: Map<number, AskedWord> | null = null;
function getWords(): Map<number, AskedWord> {
  if (words) return words;
  words = new Map();
  ([[level1, meanings1, examples1], [level2, meanings2, examples2], [level3, meanings3, examples3]] as const).forEach(([level, meanings, examples], i) => {
    const meaningOf = new Map(meanings.meanings.map((m) => [m.sourceOrder, m.meaningEs ?? ""]));
    const sentencesOf = new Map((examples.examples as { sourceOrder: number; sentences: { zh: string; pinyin: string; es: string }[] }[]).map((e) => [e.sourceOrder, e.sentences]));
    for (const w of level.words) {
      const sentences = (sentencesOf.get(w.sourceOrder) ?? []).slice(0, 3).map(({ zh, pinyin, es }) => ({ zh, pinyin, es }));
      words!.set(w.sourceOrder, { order: w.sourceOrder, hanzi: w.hanzi, pinyin: w.pinyin, meaning: meaningOf.get(w.sourceOrder) ?? "", level: i + 1, sentences });
    }
  });
  return words;
}

export const wordByOrder = (order: number): AskedWord | undefined => getWords().get(order);
/** Todas las fichas de una forma: 得 tiene varias. */
export const wordsByHanzi = (hanzi: string): AskedWord[] => [...getWords().values()].filter((w) => w.hanzi === hanzi);
