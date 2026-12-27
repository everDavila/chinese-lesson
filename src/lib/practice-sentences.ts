import { segment } from "./order.ts";

// Frases del temario HSK 1–3 para los ejercicios que parten de una frase («Escucha la frase» y
// «Teclea la palabra»). Lógica pura: quien la usa trae el contenido (en el servidor,
// practice-sentences-data.ts; en las pruebas, los mismos JSON).

export type SourceLevel = {
  level: number;
  words: readonly { hanzi: string; pinyin: string }[];
  meanings: readonly { hanzi: string; meaningEs: string }[];
  examples: readonly { hanzi: string; sentences: readonly { zh: string; pinyin: string; es: string }[] }[];
};

/** Una frase de ejemplo de una palabra, ya partida en palabras. */
export type SentenceEntry = {
  /** Con «n» delante: no es un sentido de la base, así que nada intenta guardar avance con él. */
  id: string;
  level: number;
  hanzi: string;
  pinyin: string;
  meaning: string;
  zh: string;
  zhPinyin: string;
  es: string;
  tiles: string[];
};

/**
 * Las frases que sirven: con traducción, que se dejan partir y donde la palabra sale como palabra
 * (no dentro de otra: 本 en 日本 no enseña 本). Una forma repetida en el temario (只 zhī / zhǐ) se
 * salta desde la segunda: sus frases no dicen de cuál son.
 */
export function buildEntries(sources: readonly SourceLevel[]): SentenceEntry[] {
  const lexicon = new Set(sources.flatMap((s) => s.words.map((w) => w.hanzi)));
  const seen = new Set<string>();
  const out: SentenceEntry[] = [];
  for (const { level, words, meanings, examples } of sources) {
    const meaningOf = new Map(meanings.map((m) => [m.hanzi, m.meaningEs]));
    const sentencesOf = new Map(examples.map((e) => [e.hanzi, e.sentences]));
    for (const { hanzi, pinyin } of words) {
      if (seen.has(hanzi)) continue;
      seen.add(hanzi);
      (sentencesOf.get(hanzi) ?? []).forEach((s, i) => {
        const tiles = s.es ? segment(s.zh, s.pinyin, lexicon)?.tiles.map((t) => t.zh) : undefined;
        if (!tiles?.includes(hanzi)) return;
        out.push({ id: `n${level}-${hanzi}-${i}`, level, hanzi, pinyin, meaning: meaningOf.get(hanzi) ?? "", zh: s.zh, zhPinyin: s.pinyin, es: s.es, tiles });
      });
    }
  }
  return out;
}
