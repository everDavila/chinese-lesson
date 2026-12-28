import "server-only";

import level1 from "../../contenido/hsk3-level1.json";
import level2 from "../../contenido/hsk3-level2.json";
import level3 from "../../contenido/hsk3-level3.json";
import level4 from "../../contenido/hsk3-level4.json";
import level5 from "../../contenido/hsk3-level5.json";
import level6 from "../../contenido/hsk3-level6.json";
import level7 from "../../contenido/hsk3-level7-9.json";
import { wordClasses } from "./cloze";

// Qué tipo de palabra es cada una del temario (名, 动…), para las opciones de «Completar». Sale de los JSON del
// repo, los mismos con los que se cargó el catálogo. Se arma una vez y queda en memoria.

const key = (hanzi: string, pinyin: string) => `${hanzi} ${pinyin.toLowerCase().replace(/[\s'’]/g, "")}`;
let index: Map<string, string[]> | null = null;

function load(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (k: string, classes: string[]) => out.set(k, [...new Set([...(out.get(k) ?? []), ...classes])]);
  for (const { words } of [level1, level2, level3, level4, level5, level6, level7] as { words: { hanzi: string; pinyin: string; partOfSpeech?: string | null }[] }[]) {
    for (const w of words) {
      const classes = wordClasses(w.partOfSpeech);
      if (!classes.length) continue;
      add(key(w.hanzi, w.pinyin), classes);
      add(w.hanzi, classes);
    }
  }
  return out;
}

/** Los tipos de una palabra; con dos lecturas (地 de / dì), los de esa. Vacío si no está en el temario. */
export function classesOf(hanzi: string, pinyin: string): string[] {
  index ??= load();
  return index.get(key(hanzi, pinyin)) ?? index.get(hanzi) ?? [];
}
