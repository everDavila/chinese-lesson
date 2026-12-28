import { toneOf } from "./pinyin.ts";

// Pinyin de una frase nueva (la que corrige la IA), con las lecturas del temario y no de la IA. Corta por
// la palabra más larga conocida; un carácter suelto fuera del temario toma su primera lectura. Un
// carácter con varias lecturas puede fallar: es una ayuda para leer, no contenido revisado.

export type Readings = { words: ReadonlyMap<string, string>; chars: ReadonlyMap<string, string> };
const MAX_WORD = 4;
const NUMERALS = new Set("零一二三四五六七八九十百千第月号");
// La IA pone nombres (安娜) y países que no están en el temario. Solo se usa cuando falta la lectura.
const NAMES = new Map(Object.entries({ 秘鲁: "Bìlǔ", 娜: "nà", 莎: "shā", 玛: "mǎ", 丽: "lì", 杰: "jié", 丹: "dān", 迪: "dí", 斯: "sī", 尼: "ní", 亚: "yà", 洛: "luò", 罗: "luó", 佩: "pèi", 塞: "sài", 鲁: "lǔ", 墨: "mò", 伦: "lún", 智: "zhì", 巴: "bā", 利: "lì", 德: "dé", 维: "wéi", 琳: "lín", 露: "lù" }));
const PUNCT: Record<string, string> = { "，": ",", "。": ".", "！": "!", "？": "?", "、": ",", "；": ";", "：": ":" };

/** 不 y 一 cambian de tono según lo que sigue (búshì, yí ge, yìqǐ), salvo 一 como número u ordinal. */
function sandhi(word: string, pinyin: string, before: string | undefined, after: string | undefined): string {
  if (!after || (word !== "不" && word !== "一")) return pinyin;
  const tone = toneOf(after);
  if (word === "不") return tone === 4 ? "bú" : pinyin;
  if (before && NUMERALS.has([...before].at(-1) ?? "")) return pinyin;
  return tone === 4 || after === "ge" ? "yí" : "yì";
}

export function sentencePinyin(zh: string, { words, chars }: Readings): string {
  const text = [...zh];
  const parts: { zh: string; pinyin: string; punct: boolean }[] = [];
  for (let i = 0; i < text.length; ) {
    let n = Math.min(MAX_WORD, text.length - i);
    while (n > 1 && !words.has(text.slice(i, i + n).join("")) && !NAMES.has(text.slice(i, i + n).join(""))) n--;
    const piece = text.slice(i, i + n).join("");
    const punct = !/\p{Script=Han}/u.test(piece);
    if (piece.trim()) parts.push({ zh: piece, pinyin: punct ? (PUNCT[piece] ?? piece) : (words.get(piece) ?? chars.get(piece) ?? NAMES.get(piece) ?? piece), punct });
    i += n;
  }
  const spoken = parts.map((p, i) => {
    const next = parts[i + 1];
    const first = next && !next.punct ? next.pinyin.split(/\s/)[0] : undefined;
    // Un numeral detrás (一百) lo lee el temario como palabra o queda como número.
    return p.punct ? p.pinyin : sandhi(p.zh, p.zh === "个" ? "ge" : p.pinyin, parts[i - 1]?.zh, first && (next.zh === "个" ? "ge" : first));
  });
  const out = spoken.reduce((s, p, i) => s + (i > 0 && !parts[i].punct ? " " : "") + p, "");
  return out.charAt(0).toUpperCase() + out.slice(1);
}
