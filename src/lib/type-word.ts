import { splitMeaning } from "./choose-text.ts";
import { blank, standsAlone } from "./cloze.ts";
import { shuffled } from "./pairing.ts";
import { splitPinyin, toneless } from "./pinyin.ts";
import { byFit, type SentenceEntry } from "./practice-sentences.ts";

// Ejercicio «Teclea la palabra»: una frase con hueco y su traducción; se escribe el pinyin de la
// palabra (sin tonos, como en un teclado) y luego se elige cada carácter entre los que suenan
// igual. Con teclado chino se escribe la palabra directamente. Lógica pura.

/** Sílaba sin tono, tal como se teclea (lǜ → «lv») → caracteres que se leen así. */
export type SyllableIndex = ReadonlyMap<string, readonly string[]>;
export type TypeSyllable = { typed: string; /** Barajados; incluyen el correcto. */ options: string[] };
/** Qué es un carácter que se ofreció y no era: cómo se lee aquí y qué significa, solo o dentro de una palabra. */
export type CharNote = { pinyin: string; meaning?: string; word?: { hanzi: string; meaning: string } };
export type TypeQuestion = { card: SentenceEntry; before: string; after: string; syllables: TypeSyllable[]; /** Por carácter, para explicar el que se elige mal. */ notes?: Record<string, CharNote> };

export const MAX_OPTIONS = 5;

/** Solo las letras que se teclean: sin tonos, números, espacios ni apóstrofos, y la ü como «v». */
export const typedForm = (text: string): string => toneless(text.normalize("NFD").replace(/u\u0308/gi, "v")).replace(/[^a-z]/g, "");

/** Los caracteres por sílaba, en el orden en que llegan y sin repetir. */
export function indexSyllables(chars: Iterable<string>, info: Readonly<Record<string, { pinyin: string[] } | undefined>>): SyllableIndex {
  const out = new Map<string, string[]>();
  for (const ch of new Set(chars)) {
    for (const syllable of new Set((info[ch]?.pinyin ?? []).map(typedForm))) {
      if (syllable) out.set(syllable, [...(out.get(syllable) ?? []), ch]);
    }
  }
  return out;
}

/** «shéi/shuí» son dos lecturas de la misma palabra: se enseña la primera y valen las dos. */
const readings = (pinyin: string): string[] => pinyin.split("/");

/** Una sílaba tecleada por carácter; el 儿 del erhua no es sílaba y se teclea como «r» (玩儿 wánr → wan, r). null si no cuadran. */
function typedParts(chars: readonly string[], pinyin: string): string[] | null {
  const [reading] = readings(pinyin);
  const syllables = splitPinyin(reading).map(typedForm);
  const parts: string[] = [];
  let at = 0;
  chars.forEach((c, i) => {
    const last = parts.length - 1;
    // Sobra un carácter frente a las sílabas que quedan: es el erhua de la anterior (splitPinyin deja o no la «r»).
    if (c === "儿" && last >= 0 && chars.length - i > syllables.length - at) {
      parts[last] = parts[last].replace(/r$/, "");
      parts.push("r");
    } else if (at < syllables.length) parts.push(syllables[at++]);
  });
  // Lo que se pide teclear tiene que ser el pinyin entero, sin letras de más ni de menos.
  return parts.length === chars.length && parts.join("") === typedForm(reading) ? parts : null;
}

/** Cada carácter de la palabra con otros que suenan igual. null si el pinyin no cuadra con los caracteres. */
export function syllablesOf(hanzi: string, pinyin: string, index: SyllableIndex, rng: () => number): TypeSyllable[] | null {
  const chars = [...hanzi];
  const parts = typedParts(chars, pinyin);
  return parts && parts.map((typed, i) => ({
    typed,
    options: shuffled([chars[i], ...(index.get(typed) ?? []).filter((c) => c !== chars[i]).slice(0, MAX_OPTIONS - 1)], rng),
  }));
}

/** Las frases donde la palabra va suelta y no es un trozo de otra (名 en 名字); si no hay ninguna, todas. */
function wholeOnly<T extends { card: SentenceEntry }>(list: readonly T[]): readonly T[] {
  const whole = list.filter(({ card }) => standsAlone(card.zh, card.zhPinyin, card.hanzi));
  return whole.length ? whole : list;
}

/** `n` preguntas de un nivel, una por palabra, con una frase donde la palabra sale una sola vez. */
export function buildQuestions(pool: readonly SentenceEntry[], level: number, n: number, index: SyllableIndex, rng: () => number): TypeQuestion[] {
  const usable = new Map<string, { card: SentenceEntry; before: string; after: string }[]>();
  for (const card of pool) {
    const parts = card.level === level && card.meaning ? blank(card.zh, card.hanzi) : null;
    // La frase tiene que decir algo más que la palabra.
    if (parts && card.tiles.length >= 3) usable.set(card.hanzi, [...(usable.get(card.hanzi) ?? []), { card, ...parts }]);
  }
  const out: TypeQuestion[] = [];
  for (const list of shuffled([...usable.values()], rng)) {
    if (out.length === n) break;
    const whole = wholeOnly(list);
    const pick = whole[Math.floor(rng() * whole.length)];
    const syllables = syllablesOf(pick.card.hanzi, pick.card.pinyin, index, rng);
    if (syllables) out.push({ ...pick, syllables });
  }
  return out;
}

/**
 * Una pregunta por palabra de una práctica (`words`: las frases de cada una), en su orden. Se prefiere una frase
 * que diga algo más que la palabra; si no hay, la que haya. Si la palabra se repite en todas (一边…一边), se
 * tapan también las otras apariciones para que no delaten el hueco.
 */
export function buildQuestionsFor(words: readonly (readonly SentenceEntry[])[], index: SyllableIndex, rng: () => number): TypeQuestion[] {
  return words.flatMap((sentences) => {
    const usable = sentences.flatMap((card) => {
      const parts = blank(card.zh, card.hanzi);
      return parts ? [{ card, ...parts }] : [];
    });
    if (!usable.length) usable.push(...sentences.map((card) => {
      const at = card.zh.indexOf(card.hanzi);
      return { card, before: card.zh.slice(0, at), after: card.zh.slice(at + card.hanzi.length).replaceAll(card.hanzi, "＿".repeat([...card.hanzi].length)) };
    }));
    const rich = usable.filter((u) => u.card.tiles.length >= 3);
    const pick = shuffled(wholeOnly(rich.length ? rich : usable), rng).sort((a, b) => byFit(a.card, b.card))[0];
    const syllables = pick && syllablesOf(pick.card.hanzi, pick.card.pinyin, index, rng);
    return syllables ? [{ ...pick, syllables }] : [];
  });
}

/** Lo elegido hasta ahora, más las sílabas que siguen con un solo carácter posible: ahí no hay nada que elegir. */
export function fillForced(picked: readonly string[], syllables: readonly TypeSyllable[]): string[] {
  const out = [...picked];
  while (out.length < syllables.length && syllables[out.length].options.length === 1) out.push(syllables[out.length].options[0]);
  return out;
}

/** Deshace la última elección de verdad (y lo que se rellenó solo detrás de ella). */
export function undoPick(picked: readonly string[], syllables: readonly TypeSyllable[]): string[] {
  const last = picked.findLastIndex((_, i) => syllables[i].options.length > 1);
  return last < 0 ? [...picked] : picked.slice(0, last);
}

/** Palabras del catálogo, las de niveles más fáciles primero. */
export type CatalogWord = { hanzi: string; pinyin: string; meaning: string };
/** Un significado más largo no cabe en la explicación; se busca otra forma de decirlo. */
const NOTE_MAX = 32;

/**
 * Cómo se lee `char` cuando se teclea `typed` y qué significa: la acepción principal si es palabra por sí solo y, si no,
 * una palabra del temario que lo lleva con ese sonido (店 diàn, el de 饭店 «restaurante»). `answer` no se usa de
 * ejemplo. `sounds`: todas sus lecturas. null si no se sabe cómo se lee aquí.
 */
export function charNote(char: string, typed: string, answer: string, words: readonly CatalogWord[], sounds: readonly string[]): CharNote | null {
  const mainOf = (w: CatalogWord) => splitMeaning(w.meaning).main;
  const fits = (w: CatalogWord) => mainOf(w).length > 0 && mainOf(w).length <= NOTE_MAX;
  // Con qué sílaba sale el carácter en cada palabra; solo las que se teclean igual.
  const heard = words.flatMap((w) => {
    const at = [...w.hanzi].indexOf(char);
    const parts = at < 0 ? [] : splitPinyin(readings(w.pinyin)[0]);
    return parts.length === [...w.hanzi].length && typedForm(parts[at]) === typed ? [{ w, pinyin: parts[at].toLowerCase() }] : [];
  });
  const alone = heard.find(({ w }) => w.hanzi === char && fits(w));
  const inside = heard.filter(({ w }) => w.hanzi !== char && w.hanzi !== answer && fits(w)).sort((a, b) => a.w.hanzi.length - b.w.hanzi.length)[0];
  const same = [...new Set(sounds.map((s) => s.toLowerCase()).filter((s) => typedForm(s) === typed))];
  // Dentro de una palabra el tono puede cambiar (yí gè) o perderse: manda la lectura suelta, si es una sola.
  const pinyin = alone?.pinyin ?? (same.length === 1 ? same[0] : inside?.pinyin);
  if (!pinyin) return null;
  if (alone) return { pinyin, meaning: mainOf(alone.w) };
  return inside ? { pinyin, word: { hanzi: inside.w.hanzi, meaning: mainOf(inside.w) } } : { pinyin };
}

/** Una sílaba de lo escrito, frente a la que era. */
export type TypedPart = { text: string; right: boolean };

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/**
 * Lo escrito, repartido entre las sílabas de la palabra para señalar solo la que falló («jiutian» → jiu ✓, tian ✗).
 * Se corta donde más se parece. Si no se parece a la palabra («hotel»), va entero: no hay sílaba que señalar.
 */
export function splitTyped(typed: string, syllables: readonly Pick<TypeSyllable, "typed">[]): TypedPart[] {
  const text = typedForm(typed);
  const want = syllables.map((s) => s.typed);
  type Cut = { parts: string[]; cost: number; exact: number };
  const cut = (from: number, k: number): Cut => {
    if (k === want.length - 1) {
      const last = text.slice(from);
      return { parts: [last], cost: distance(last, want[k]), exact: last === want[k] ? 1 : 0 };
    }
    let best: Cut | null = null;
    for (let to = from; to <= text.length; to++) {
      const part = text.slice(from, to);
      const rest = cut(to, k + 1);
      const now = { parts: [part, ...rest.parts], cost: distance(part, want[k]) + rest.cost, exact: (part === want[k] ? 1 : 0) + rest.exact };
      if (!best || now.cost < best.cost || (now.cost === best.cost && now.exact > best.exact)) best = now;
    }
    return best!;
  };
  // El campo admite texto largo; cortarlo de todas las formas solo tiene sentido si mide como la palabra.
  const size = want.join("").length;
  const best = text.length <= size * 2 ? cut(0, 0) : null;
  if (!best || (!best.exact && best.cost > size / 2)) return [{ text: typed.trim(), right: false }];
  return best.parts.map((part, i) => ({ text: part, right: part === want[i] }));
}

const HAN = /\p{Script=Han}/u;

/**
 * Lo escrito, contra la palabra: «word» si ya es la palabra en chino, «sound» si el pinyin es ese (falta
 * elegir los caracteres) y «wrong» si no.
 */
export function judgeTyped(typed: string, question: Pick<TypeQuestion, "card">): "word" | "sound" | "wrong" {
  if (HAN.test(typed)) return typed.replace(/\s+/g, "") === question.card.hanzi ? "word" : "wrong";
  return readings(question.card.pinyin).some((r) => typedForm(r) === typedForm(typed)) ? "sound" : "wrong";
}
