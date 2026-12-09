import { huntItems, type HuntItem } from "./tone-hunt.ts";
import type { MessageWord } from "./tone-radio.ts";

// Episodios de «La radio de Xiaomo»: un tema, sus caracteres sueltos y su grabación final. Cada
// carácter es un fragmento que, al recuperarse, destapa una palabra de la grabación (que lo
// contiene). El pinyin de los caracteres sale de data/characters.json; los significados y las
// palabras son un BORRADOR sin revisar (política de contenido): se muestran con aviso.
//
// Episodio 01 · Familia: el marco (BRIEF-JUEGOS-RENSHI.md) solo trae 妈 爸 奶 孩; 哥 y 姐 los
// añadió el diseño para llegar a seis y están PENDIENTES de confirmar con quien cura los temas.
// La grabación es «妈妈，爸爸，奶奶，孩子，哥哥，姐姐»: una niña nombrando a su familia. Ninguna
// de sus parejas cambia de tono (segunda sílaba neutra), y es un audio natural aparte: no se evalúa.
export type EpisodeCharacter = {
  hanzi: string;
  meaning: string;
  /** La palabra de la grabación que este fragmento destapa. */
  word: { hanzi: string; pinyin: string; es: string };
};

export const EPISODE_FAMILIA: readonly EpisodeCharacter[] = [
  { hanzi: "妈", meaning: "mamá", word: { hanzi: "妈妈", pinyin: "māma", es: "mamá" } },
  { hanzi: "爸", meaning: "papá", word: { hanzi: "爸爸", pinyin: "bàba", es: "papá" } },
  { hanzi: "奶", meaning: "leche (en 奶奶, abuela)", word: { hanzi: "奶奶", pinyin: "nǎinai", es: "abuela" } },
  { hanzi: "孩", meaning: "niño", word: { hanzi: "孩子", pinyin: "háizi", es: "niño" } },
  { hanzi: "哥", meaning: "hermano mayor", word: { hanzi: "哥哥", pinyin: "gēge", es: "hermano mayor" } },
  { hanzi: "姐", meaning: "hermana mayor", word: { hanzi: "姐姐", pinyin: "jiějie", es: "hermana mayor" } },
];

/** Los fragmentos del episodio, en el orden de la lista y con una sola lectura por carácter. */
export function episodeItems(
  episode: readonly { hanzi: string; meaning: string }[],
  characters: Record<string, { pinyin: readonly string[] } | undefined>,
): HuntItem[] {
  return huntItems(episode.map((c) => ({ hanzi: c.hanzi, pinyin: characters[c.hanzi]?.pinyin[0] ?? "", meaning: c.meaning })).filter((w) => w.pinyin));
}

/** Las palabras de la grabación, en el orden de la lista. */
export function episodeMessage(episode: readonly EpisodeCharacter[]): MessageWord[] {
  return episode.map((c) => ({ fragment: c.hanzi, ...c.word }));
}
