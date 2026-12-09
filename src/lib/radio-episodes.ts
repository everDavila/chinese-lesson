import { huntItems, type HuntItem } from "./tone-hunt.ts";

// Episodios de «La radio de Xiaomo»: un tema, sus caracteres sueltos y una grabación final
// (la frase vive en tone-radio.ts). El pinyin sale de data/characters.json; los significados
// son un BORRADOR sin revisar (política de contenido): se muestran con aviso.
//
// Episodio 01 · Familia: el marco (BRIEF-JUEGOS-RENSHI.md) solo trae 妈 爸 奶 孩; 哥 y 姐 los
// añadió el diseño para llegar a seis y están PENDIENTES de confirmar con quien cura los temas.
export const EPISODE_FAMILIA = [
  { hanzi: "妈", meaning: "mamá" },
  { hanzi: "爸", meaning: "papá" },
  { hanzi: "奶", meaning: "leche (en 奶奶, abuela)" },
  { hanzi: "孩", meaning: "niño" },
  { hanzi: "哥", meaning: "hermano mayor" },
  { hanzi: "姐", meaning: "hermana mayor" },
] as const;

/** Los fragmentos del episodio, en el orden de la lista y con una sola lectura por carácter. */
export function episodeItems(
  episode: readonly { hanzi: string; meaning: string }[],
  characters: Record<string, { pinyin: readonly string[] } | undefined>,
): HuntItem[] {
  return huntItems(episode.map((c) => ({ hanzi: c.hanzi, pinyin: characters[c.hanzi]?.pinyin[0] ?? "", meaning: c.meaning })).filter((w) => w.pinyin));
}
