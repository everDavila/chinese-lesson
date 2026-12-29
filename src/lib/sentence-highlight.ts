// Dónde está la palabra dentro de su oración de ejemplo, en las tres líneas (hanzi,
// pinyin y traducción), para resaltarla con el mismo color. Lógica pura: si no la
// encuentra con seguridad devuelve null y no se resalta nada (mejor nada que mal).

export type Span = { start: number; end: number };

const isLetter = (c: string | undefined) => c !== undefined && /\p{L}/u.test(c);
/** La letra sin tilde ni marca de tono (ǐ → i, ü → u, é → e). */
const base = (c: string) => c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** El hanzi de la palabra dentro de la frase en chino. */
export function findHanzi(sentence: string, hanzi: string): Span | null {
  const at = hanzi ? sentence.indexOf(hanzi) : -1;
  return at < 0 ? null : { start: at, end: at + hanzi.length };
}

/**
 * El pinyin de la palabra dentro del pinyin de la frase, sin importar espacios ni
 * mayúsculas («xǐ huan» encuentra «Xǐhuan»). Tiene que empezar y terminar en borde de
 * palabra. Si con tonos no aparece (sandhi de 一/不 marcado distinto), prueba sin tonos.
 */
export function findPinyin(sentence: string, pinyin: string): Span | null {
  const chars = [...sentence];
  // Posiciones en `sentence` (en unidades de JS) de cada letra que no es espacio ni apóstrofo.
  const kept: { ch: string; from: number; to: number }[] = [];
  let pos = 0;
  for (const ch of chars) {
    if (!/[\s'’]/.test(ch)) kept.push({ ch, from: pos, to: pos + ch.length });
    pos += ch.length;
  }
  const needle = [...pinyin.replace(/[\s'’]/g, "")];
  if (needle.length === 0) return null;
  for (const norm of [(c: string) => c.toLowerCase(), base]) {
    const n = needle.map(norm);
    for (let i = 0; i + n.length <= kept.length; i++) {
      if (!n.every((c, j) => norm(kept[i + j].ch) === c)) continue;
      const start = kept[i].from;
      const end = kept[i + n.length - 1].to;
      if (isLetter(sentence[start - 1]) || isLetter(sentence[end])) continue;
      return { start, end };
    }
  }
  return null;
}

/**
 * Una de las acepciones del significado («beber; tomar», «té (bebida)») dentro de la
 * traducción, como palabra entera y sin importar mayúsculas ni tildes. Prueba primero
 * la forma exacta (las más largas antes) y luego otras formas del mismo vocablo
 * («bebo», «amigos»). Los irregulares («voy» por «ir») no los encuentra: null.
 */
export function findMeaning(sentence: string, meaning: string): Span | null {
  const variants = meaning
    .replace(/\([^)]*\)/g, "")
    .split(/[;,/]| o /)
    .map((v) => v.trim())
    .filter((v) => v.length > 1)
    .sort((a, b) => b.length - a.length);
  // `base` conserva la longitud letra a letra en español (é → e), así los índices valen.
  const hay = [...sentence].map(base).join("");
  for (const v of variants) {
    const exact = findWhole(hay, [...v].map(base).join(""), (at) => !accentPair(sentence.slice(at, at + v.length), v));
    if (exact) return exact;
  }
  // Mismo hanzi, otra forma: «beber» → «bebo», «amigo» → «amigos», «alto» → «alta».
  for (const v of variants) {
    if (/\s/.test(v)) continue;
    const stem = stemOf([...v].map(base).join(""));
    if (stem.length < 3) continue;
    for (const m of hay.matchAll(/\p{L}+/gu)) {
      const word = m[0];
      if (word.startsWith(stem) && INFLECTION.test(word.slice(stem.length)) && !accentPair(sentence.slice(m.index, m.index + word.length), word)) return { start: m.index, end: m.index + word.length };
    }
  }
  return null;
}

/** `needle` como palabra entera dentro de `hay`, la primera que `ok` acepte. */
function findWhole(hay: string, needle: string, ok: (at: number) => boolean = () => true): Span | null {
  for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    if (!isLetter(hay[at - 1]) && !isLetter(hay[end]) && ok(at)) return { start: at, end };
  }
  return null;
}

/** «Está mal» no lleva «esta», ni «él» es «el»: palabras que solo la tilde distingue. */
const ACCENT_PAIRS = new Set(["esta", "el", "si", "se", "tu", "mi", "de", "mas", "solo"]);
const accentPair = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => s.normalize("NFC").toLowerCase());
  return x !== y && ACCENT_PAIRS.has([...x].map(base).join(""));
};

/** Como `findMeaning`, para la traducción al inglés: «to buy; to purchase» encuentra «buying», «movie» encuentra «movies». */
export function findEnglish(sentence: string, meaning: string): Span | null {
  const variants = meaning
    .replace(/\([^)]*\)/g, "")
    .split(/[;,/]/)
    .map((v) => v.trim().toLowerCase().replace(/^(?:to be|to|a|an|the) (?=\S)/, ""))
    .filter((v) => v.length > 1 || v === "i")
    .sort((a, b) => b.length - a.length);
  const hay = sentence.toLowerCase();
  for (const v of variants) {
    const exact = findWhole(hay, v);
    if (exact) return exact;
  }
  for (const v of variants) {
    if (!/^[a-z]{3,}$/.test(v)) continue;
    const last = v.slice(-1);
    const forms = [`${v}s`, `${v}es`, `${v}ed`, `${v}ing`, `${v}${last}ed`, `${v}${last}ing`];
    if (last === "e") forms.push(`${v}d`, `${v.slice(0, -1)}ing`);
    if (last === "y") forms.push(`${v.slice(0, -1)}ies`, `${v.slice(0, -1)}ied`);
    for (const form of forms) {
      const found = findWhole(hay, form);
      if (found) return found;
    }
  }
  return null;
}

/** Lo que equivale a la palabra en cada traducción, marcado a mano; «» si no hay nada que pintar. */
export type Mark = { es?: string; en?: string };

/** El tramo de la traducción que se pinta: lo marcado a mano y, si no hay (o la frase cambió y ya no aparece), la regla. */
export function findTranslation(sentence: { es: string; en?: string; mark?: Mark }, meaning: string, lang: "es" | "en" = "es"): Span | null {
  const text = sentence[lang] ?? "";
  const mark = sentence.mark?.[lang];
  if (mark === "") return null;
  return (mark ? findWhole(text, mark) : null) ?? (lang === "es" ? findMeaning : findEnglish)(text, meaning);
}

/** La raíz para buscar otras formas: el verbo sin -ar/-er/-ir, el nombre sin su vocal final. */
function stemOf(word: string): string {
  if (/(ar|er|ir)$/.test(word)) return word.slice(0, -2);
  if (/[aeo]$/.test(word)) return word.slice(0, -1);
  return word;
}

/** Terminaciones frecuentes de verbo regular, plural y género (sin tildes, ya normalizadas). */
const INFLECTION =
  /^(|o|a|e|s|os|as|es|i|amos|emos|imos|ais|eis|is|an|en|aste|iste|o|io|aron|ieron|aba|abas|abamos|aban|ia|ias|iamos|ian|ara|era|ira|aran|eran|iran|ando|iendo|ado|ido|ada|ida|ados|idos|adas|idas|ar|er|ir)$/;
