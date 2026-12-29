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
import characters from "../../data/characters.json";
import { readStrokes } from "./hanzi-data";
import type { Lesson } from "./lesson-types";
import { shuffled, type PairCard } from "./pairing";
import { buildEntries, type SentenceEntry } from "./practice-sentences";
import { indexMonosyllables, toneItem, toneTwins, type ToneTwin, type ToneTwins } from "./tone-quiz";
import { type CatalogWord, charNote, indexSyllables, type SyllableIndex, type TypeQuestion } from "./type-word";

// Las frases de HSK 1–3 de «Escucha la frase» y «Teclea la palabra». Salen de los JSON del repo (los mismos
// textos que la base, así que tienen audio de Xiaoxiao): el laboratorio es público y el catálogo pide sesión.
// En Practicar las preguntas usan las frases de la base; de aquí salen las opciones falsas y los caracteres
// que suenan igual, sin otra consulta. Se parte una vez y queda en memoria.

export const LAB_LEVELS = [1, 2, 3] as const;
export type LabLevel = (typeof LAB_LEVELS)[number];
/** Frases por tanda: 10 son 10. */
export const LAB_AMOUNT = 10;

/** `?nivel=` de la URL; cualquier otra cosa es HSK 1. */
export const parseLabLevel = (value: string | string[] | undefined): LabLevel => LAB_LEVELS.find((l) => String(l) === value) ?? 1;

let entries: SentenceEntry[] | null = null;
export function getEntries(): SentenceEntry[] {
  return (entries ??= buildEntries([
    { level: 1, words: level1.words, meanings: meanings1.meanings, examples: examples1.examples },
    { level: 2, words: level2.words, meanings: meanings2.meanings, examples: examples2.examples },
    { level: 3, words: level3.words, meanings: meanings3.meanings, examples: examples3.examples },
  ]));
}

let syllables: SyllableIndex | null = null;
/** Los caracteres de HSK 1–3 por sílaba, los de niveles más fáciles primero. */
export function getSyllables(): SyllableIndex {
  const chars = [level1, level2, level3].flatMap((l) => l.words.flatMap((w) => [...w.hanzi]));
  return (syllables ??= indexSyllables(chars, characters as Record<string, { pinyin: string[] }>));
}

let catalogWords: CatalogWord[] | null = null;
/** «Teclear»: a cada carácter que se ofrece y no es, cómo se lee y qué significa, para explicarlo si se elige. */
export function withCharNotes(questions: readonly TypeQuestion[]): TypeQuestion[] {
  const info = characters as Record<string, { pinyin: string[] } | undefined>;
  const words = (catalogWords ??= [meanings1, meanings2, meanings3].flatMap(({ meanings }) => meanings.map((m) => ({ hanzi: m.hanzi, pinyin: m.pinyin, meaning: m.meaningEs }))));
  return questions.map((q) => {
    const answer = [...q.card.hanzi];
    const notes = Object.fromEntries(q.syllables.flatMap(({ typed, options }, i) => options.flatMap((c) => {
      const note = c === answer[i] ? null : charNote(c, typed, q.card.hanzi, words, info[c]?.pinyin ?? []);
      return note ? [[c, note] as const] : [];
    })));
    return { ...q, notes };
  });
}

/** «Parejas»: palabras de los niveles de la lección, por si a una ronda le falta de dónde sacar el significado que sobra. */
export function getSpareCards(lesson: Lesson, rng: () => number): PairCard[] {
  const top = Math.max(1, ...lesson.items.map((it) => it.word.hsk ?? 1));
  const words = new Map(getEntries().flatMap((e) => (e.level <= top && e.meaning ? [[e.hanzi, e] as const] : [])));
  return shuffled([...words.values()], rng).slice(0, 12).map((e) => ({ id: e.id, hanzi: e.hanzi, pinyin: e.pinyin, meaning: e.meaning }));
}

let monosyllables: ReadonlyMap<string, ToneTwin> | null = null;
/** «Tonos»: con qué palabra real de HSK 1–3 se confunde cada una si se cambia el tono (买 / 卖). */
export function getToneTwins(lesson: Lesson): ToneTwins {
  const sources = [[level1, meanings1], [level2, meanings2], [level3, meanings3]] as const;
  monosyllables ??= indexMonosyllables(sources.flatMap(([level, { meanings }]) => {
    const meaningOf = new Map(meanings.map((m) => [m.hanzi, m.meaningEs]));
    return level.words.map((w) => ({ hanzi: w.hanzi, pinyin: w.pinyin, meaning: meaningOf.get(w.hanzi) ?? "" }));
  }));
  const items = lesson.items.flatMap((it, i) => {
    const sense = it.word.senses[it.senseIndex];
    return (sense && toneItem({ id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, meaning: "", pinyin: sense.pinyin })) || [];
  });
  return toneTwins(items, monosyllables);
}

/** Banco de «Escribir»: las palabras pedidas de HSK 1 a 3, con sus trazos y su primera frase. */
export function writeLessonOf(hanzi: readonly string[]): Lesson {
  const sources = [[level1, meanings1, examples1], [level2, meanings2, examples2], [level3, meanings3, examples3]] as const;
  const items = hanzi.flatMap((h) => sources.flatMap(([, { meanings }, { examples }], i) => {
    const m = meanings.find((x) => x.hanzi === h);
    const s = examples.find((x) => x.hanzi === h)?.sentences[0];
    if (!m) return [];
    return [{
      senseId: `n-${h}`,
      senseIndex: 0,
      characters: Array.from(h).map((char) => ({ char, info: null, strokes: readStrokes(char) })),
      word: { hanzi: h, hsk: i + 1, senses: [{ pinyin: m.pinyin, category: "", meaning: { es: m.meaningEs, en: "" }, sentences: s ? [{ zh: s.zh, pinyin: s.pinyin, es: s.es, en: "" }] : [] }] },
    }];
  }).slice(0, 1));
  return { title: "Escribir", componentMeanings: {}, items };
}

/** La lección que abre la ficha de cada palabra en la pantalla final. */
export function lessonOf(title: string, used: readonly SentenceEntry[]): Lesson {
  return {
    title,
    componentMeanings: {},
    items: used.map((e) => ({
      senseId: e.id,
      senseIndex: 0,
      characters: [],
      word: { hanzi: e.hanzi, hsk: e.level, senses: [{ pinyin: e.pinyin, category: "", meaning: { es: e.meaning, en: "" }, sentences: [{ zh: e.zh, pinyin: e.zhPinyin, es: e.es, en: "" }] }] },
    })),
  };
}
