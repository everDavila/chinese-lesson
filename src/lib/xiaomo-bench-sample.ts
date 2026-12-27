import type { Lesson, LessonItem } from "./lesson-types.ts";

// Datos de ejemplo del banco de pruebas de Xiaomo (/lab/xiaomo/pilot). Fijos y sin base de
// datos: el banco necesita saber la respuesta correcta de cada ejercicio objetivo para
// probar el acierto y el fallo, y la lección de ejemplo de la base puede cambiar.
// Los usan los componentes REALES (PinyinGame, ChooseGame, ClozeGame, OrderGame).

export type BenchWord = { hanzi: string; pinyin: string; es: string; sentence: { zh: string; pinyin: string; es: string; tiles: string[] } };

export const BENCH_WORDS: BenchWord[] = [
  { hanzi: "茶", pinyin: "chá", es: "té", sentence: { zh: "我喜欢喝茶。", pinyin: "wǒ xǐhuan hē chá.", es: "Me gusta beber té.", tiles: ["我", "喜欢", "喝", "茶"] } },
  { hanzi: "喝", pinyin: "hē", es: "beber", sentence: { zh: "我想喝水。", pinyin: "wǒ xiǎng hē shuǐ.", es: "Quiero beber agua.", tiles: ["我", "想", "喝", "水"] } },
  { hanzi: "水", pinyin: "shuǐ", es: "agua", sentence: { zh: "请给我一杯水。", pinyin: "qǐng gěi wǒ yì bēi shuǐ.", es: "Dame un vaso de agua, por favor.", tiles: ["请", "给", "我", "一", "杯", "水"] } },
  { hanzi: "书", pinyin: "shū", es: "libro", sentence: { zh: "这是我的书。", pinyin: "zhè shì wǒ de shū.", es: "Este es mi libro.", tiles: ["这", "是", "我", "的", "书"] } },
  { hanzi: "朋友", pinyin: "péngyou", es: "amigo", sentence: { zh: "他是我的朋友。", pinyin: "tā shì wǒ de péngyou.", es: "Él es mi amigo.", tiles: ["他", "是", "我", "的", "朋友"] } },
];

/** Las palabras del «catálogo» que parten las frases de Ordenar. */
export const BENCH_LEXICON: ReadonlySet<string> = new Set(BENCH_WORDS.flatMap((w) => w.sentence.tiles));

export function benchLesson(): Lesson {
  const items: LessonItem[] = BENCH_WORDS.map((w) => ({
    word: { hanzi: w.hanzi, hsk: 1, senses: [{ pinyin: w.pinyin, category: "ejemplo", meaning: { es: w.es, en: w.es }, sentences: [{ zh: w.sentence.zh, pinyin: w.sentence.pinyin, es: w.sentence.es, en: w.sentence.es }] }] },
    senseIndex: 0,
    characters: [],
  }));
  return { title: "Ejemplo de Xiaomo", items, componentMeanings: {} };
}

/** Las 20 palabras de `?p=parejas20`: cuatro rondas de Emparejar, con significados como los del catálogo («querer; deber»). */
export const BENCH_PAIRS: readonly (readonly [hanzi: string, pinyin: string, es: string])[] = [
  ["了", "le", "partícula que indica cambio o acción completada"], ["是", "shì", "es; ser; sí"], ["你", "nǐ", "tú"], ["要", "yào", "querer; haber de; deber"], ["也", "yě", "también"],
  ["我", "wǒ", "yo"], ["他", "tā", "él"], ["不", "bù", "no"], ["有", "yǒu", "tener; haber"], ["人", "rén", "persona"],
  ["这", "zhè", "este; esto"], ["好", "hǎo", "bueno; bien"], ["来", "lái", "venir"], ["去", "qù", "ir"], ["说", "shuō", "decir; hablar"],
  ["看", "kàn", "mirar; leer"], ["想", "xiǎng", "pensar; extrañar"], ["会", "huì", "saber hacer; poder"], ["在", "zài", "estar en"], ["朋友", "péngyou", "amigo"],
];

export function benchPairsLesson(): Lesson {
  // Solo 朋友 trae oración: así se prueba la ficha del resultado con y sin contexto.
  const sentencesOf = (hanzi: string) => BENCH_WORDS.filter((w) => w.hanzi === hanzi).map(({ sentence: s }) => ({ zh: s.zh, pinyin: s.pinyin, es: s.es, en: s.es }));
  const items: LessonItem[] = BENCH_PAIRS.map(([hanzi, pinyin, es]) => ({
    word: { hanzi, hsk: 1, senses: [{ pinyin, category: "ejemplo", meaning: { es, en: es }, sentences: sentencesOf(hanzi) }] },
    senseIndex: 0,
    characters: [],
  }));
  return { title: "Frecuencia 1–50", items, componentMeanings: {} };
}
