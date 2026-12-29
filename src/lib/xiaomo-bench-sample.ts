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

/** `?p=elegir-largas`: lo que pone a prueba la hoja de «Elegir» (palabras de cuatro hanzi, significados largos, matices). */
const BENCH_LONG: readonly (readonly [hanzi: string, pinyin: string, es: string, zh: string, py: string, tr: string, nuance?: string])[] = [
  ["认识", "rènshi", "conocer; reconocer; estar familiarizado con", "你认识我吗？", "Nǐ rènshi wǒ ma?", "¿Me conoces?", "Saber un dato es 知道; conocer más a fondo, 了解."],
  ["不好意思", "bù hǎoyìsi", "disculpa (por algo leve); sentir vergüenza", "不好意思，我要走了。", "Bù hǎoyìsi, wǒ yào zǒu le.", "Disculpa, me tengo que ir."],
  ["知道", "zhīdào", "saber; estar al tanto de", "我知道他的名字。", "Wǒ zhīdào tā de míngzi.", "Sé su nombre.", "Para conocer a una persona o reconocer algo se usa 认识."],
  ["没意思", "méi yìsi", "aburrido; sin interés", "这本书没意思。", "Zhè běn shū méi yìsi.", "Este libro es aburrido."],
  ["了", "le", "partícula que indica cambio o acción completada", "我吃了。", "Wǒ chī le.", "Ya comí."],
  ["位", "wèi", "clasificador de personas; posición; asiento", "那位是我的老师。", "Nà wèi shì wǒ de lǎoshī.", "Esa persona es mi profesor."],
];

export function benchLongLesson(): Lesson {
  const items: LessonItem[] = BENCH_LONG.map(([hanzi, pinyin, es, zh, py, tr, nuance]) => ({
    word: { hanzi, hsk: 1, senses: [{ pinyin, category: "ejemplo", meaning: { es, en: es }, nuance: nuance ? { es: nuance, en: nuance } : undefined, sentences: [{ zh, pinyin: py, es: tr, en: tr }] }] },
    senseIndex: 0,
    characters: [],
  }));
  return { title: "Palabras largas", items, componentMeanings: {} };
}

/** `?p=completar-largas`: lo que estira la hoja de «Completar»: frases largas, partículas, palabras de cuatro hanzi y pinyin que no deja cortar (儿). */
const BENCH_CLOZE: readonly (readonly [hanzi: string, pinyin: string, es: string, type: string, zh: string, py: string, tr: string])[] = [
  ["认得", "rènde", "reconocer; conocer", "动", "房子里面的人我一个也不认得。", "Fángzi lǐmiàn de rén wǒ yí gè yě bú rènde.", "No reconocí a nadie en la habitación."],
  ["地", "de", "partícula que une la manera con el verbo", "助", "他慢慢地走。", "Tā mànmàn de zǒu.", "Camina despacio."],
  ["不好意思", "bù hǎoyìsi", "disculpa (por algo leve); sentir vergüenza", "动", "真不好意思，让你等了这么长时间。", "Zhēn bù hǎoyìsi, ràng nǐ děng le zhème cháng shíjiān.", "Disculpa por hacerte esperar tanto tiempo."],
  ["一点儿", "yìdiǎnr", "un poco", "数量", "我想喝一点儿水。", "Wǒ xiǎng hē yìdiǎnr shuǐ.", "Quiero beber un poco de agua."],
  ["见面", "jiànmiàn", "reunirse con alguien (cara a cara); encuentro", "动", "我们可以在二月二十八日下午三点左右在学校门口见面，然后一起去看电影吗？", "Wǒmen kěyǐ zài Èryuè èrshíbā rì xiàwǔ sān diǎn zuǒyòu zài xuéxiào ménkǒu jiànmiàn, ránhòu yìqǐ qù kàn diànyǐng ma?", "¿Podemos vernos el 28 de febrero alrededor de las tres de la tarde en la puerta de la escuela y luego ir juntos al cine?"],
  ["不但", "búdàn", "no solo", "连", "他不但会说汉语，还会写汉字。", "Tā búdàn huì shuō Hànyǔ, hái huì xiě Hànzì.", "No solo habla chino: también sabe escribir caracteres."],
];
export function benchCloze() {
  const items: LessonItem[] = BENCH_CLOZE.map(([hanzi, pinyin, es, , zh, py, tr]) => ({
    word: { hanzi, hsk: 2, senses: [{ pinyin, category: "ejemplo", meaning: { es, en: es }, sentences: [{ zh, pinyin: py, es: tr, en: tr }] }] },
    senseIndex: 0,
    characters: [],
  }));
  const extras = ([
    ["记得", "jìde", "recordar", "动"], ["觉得", "juéde", "sentir; pensar", "动"], ["听见", "tīngjiàn", "oír", "动"], ["得", "de", "partícula que introduce el complemento de grado o resultado", "助"],
    ["的", "de", "partícula posesiva o atributiva", "助"], ["虽然", "suīrán", "aunque; si bien", "连"], ["因为", "yīnwèi", "porque", "连"], ["但是", "dànshì", "pero; sin embargo", "连"],
  ] as const).map(([hanzi, pinyin, meaning, type]) => ({ id: `vista:${hanzi}`, hanzi, pinyin, meaning, sentences: [], classes: [type] }));
  return { lesson: { title: "Completar", items, componentMeanings: {} } satisfies Lesson, material: { classes: Object.fromEntries(BENCH_CLOZE.map((c, i) => [`n${i}`, [c[3]]])), extras } };
}

/** `?p=oir-parecidas`: palabras de «Escuchar» con otras ya vistas que suenan parecido, y los casos que estiran la pantalla. */
const BENCH_LISTEN: readonly (readonly [hanzi: string, pinyin: string, es: string, zh: string, py: string, tr: string])[] = [
  ["词典", "cídiǎn", "diccionario", "我有词典。", "Wǒ yǒu cídiǎn.", "Tengo un diccionario."],
  ["四", "sì", "cuatro", "今天是星期四。", "Jīntiān shì xīngqīsì.", "Hoy es jueves."],
  ["报纸", "bàozhǐ", "periódico", "她买了报纸。", "Tā mǎi le bàozhǐ.", "Ella compró el periódico."],
  ["信", "xìn", "carta; creer; confiar", "你有一封信。", "Nǐ yǒu yì fēng xìn.", "Tienes una carta."],
  ["见面", "jiànmiàn", "reunirse con alguien (cara a cara); encuentro", "我们可以在二月二十八日三时左右见面吗？", "Wǒmen kěyǐ zài Èryuè èrshíbā rì sān shí zuǒyòu jiànmiàn ma?", "¿Podemos vernos el 28 de febrero alrededor de las tres?"],
  ["不好意思", "bù hǎoyìsi", "disculpa (por algo leve); sentir vergüenza", "不好意思，我要走了。", "Bù hǎoyìsi, wǒ yào zǒu le.", "Disculpa, me tengo que ir."],
];
export const BENCH_ALIKES = ([
  ["字典", "zìdiǎn", "diccionario de caracteres chinos"], ["是", "shì", "es; ser; sí"], ["岁", "suì", "año de edad"], ["包子", "bāozi", "panecillo al vapor relleno"],
  ["姓", "xìng", "apellido; apellidarse"], ["前面", "qiánmiàn", "adelante; delante de"], ["上面", "shàngmiàn", "arriba; encima"], ["没意思", "méi yìsi", "aburrido; sin interés"], ["不客气", "bú kèqi", "de nada, no hay de qué"],
] as const).map(([hanzi, pinyin, meaning]) => ({ id: `parecida:${hanzi}`, hanzi, pinyin, meaning }));

export function benchListenLesson(): Lesson {
  const items: LessonItem[] = BENCH_LISTEN.map(([hanzi, pinyin, es, zh, py, tr]) => ({
    word: { hanzi, hsk: 2, senses: [{ pinyin, category: "ejemplo", meaning: { es, en: es }, sentences: [{ zh, pinyin: py, es: tr, en: tr }] }] },
    senseIndex: 0,
    characters: [],
  }));
  return { title: "Escuchar", items, componentMeanings: {} };
}

/** `?p=ordenar-largas`: lo que estira la hoja de «Ordenar»: de 3 a 8 piezas, dos renglones, comas y otro orden válido. */
const BENCH_ORDER: readonly (readonly [es: string, zh: string, pinyin: string, pieces: string, hanzi: string, meaning: string])[] = [
  ["Ellos juegan básquet en la cancha.", "他们在球场打篮球。", "Tāmen zài qiúchǎng dǎ lánqiú.", "他们 在 球场 打 篮球", "球场", "cancha"],
  ["¿Qué estás estudiando?", "你学什么？", "Nǐ xué shénme?", "你 学 什么", "学", "estudiar"],
  ["A ella no le gusta el color de esta falda.", "她不喜欢这条裙子的颜色。", "Tā bù xǐhuan zhè tiáo qúnzi de yánsè.", "她 不 喜欢 这 条 裙子 的 颜色", "裙子", "falda"],
  ["Hoy tengo tres clases.", "今天我有三节课。", "Jīntiān wǒ yǒu sān jié kè.", "今天 我 有 三 节 课", "节", "clasificador para clases"],
  ["Salió aunque llovía mucho.", "雨很大，但是他还是出门了。", "Yǔ hěn dà, dànshì tā háishi chūmén le.", "雨 很 大 但是 他 还是 出门 了", "但是", "pero; sin embargo"],
  ["Buscamos una casa agradable para vivir.", "我们在找一个漂亮的屋子住。", "Wǒmen zài zhǎo yí gè piàoliang de wūzi zhù.", "我们 在 找 一个 漂亮 的 屋子 住", "屋子", "habitación"],
];
export function benchOrder() {
  const adjusts = Object.fromEntries(BENCH_ORDER.map(([, zh, , pieces]) => [zh, { piezas: pieces.split(" "), ...(zh.startsWith("今天我") && { otrosOrdenes: [["我", "今天", "有", "三", "节", "课"]] }) }]));
  const cards = BENCH_ORDER.map(([es, zh, pinyin, , hanzi, meaning], i) => ({ id: `n${i}`, hanzi, pinyin: "", meaning, sentences: [{ zh, pinyin, es }] }));
  const items: LessonItem[] = cards.map((c) => ({
    word: { hanzi: c.hanzi, hsk: 2, senses: [{ pinyin: "", category: "ejemplo", meaning: { es: c.meaning, en: c.meaning }, sentences: c.sentences.map((s) => ({ ...s, en: s.es })) }] },
    senseIndex: 0,
    characters: [],
  }));
  return { lesson: { title: "Ordenar", items, componentMeanings: {} } satisfies Lesson, cards, adjusts };
}

/** `?p=pinyin-largas`: lo que estira el renglón de «Pinyin»: ü, erhua, 一 y 不, cuatro hanzi, dos lecturas y sílabas largas. */
const BENCH_PINYIN: readonly (readonly [hanzi: string, pinyin: string, es: string, zh: string, py: string, tr: string])[] = [
  ["眼睛", "yǎnjing", "ojo", "你的眼睛真漂亮。", "Nǐ de yǎnjing zhēn piàoliang.", "Tienes unos ojos realmente hermosos."],
  ["女儿", "nǚ’ér", "hija", "我爱我的女儿。", "Wǒ ài wǒ de nǚ’ér.", "Quiero a mi hija."],
  ["一点儿", "yìdiǎnr", "un poco; un poquito", "我想喝一点儿水。", "Wǒ xiǎng hē yìdiǎnr shuǐ.", "Quiero beber un poco de agua."],
  ["出租车", "chūzūchē", "taxi", "我坐出租车去。", "Wǒ zuò chūzūchē qù.", "Iré en taxi."],
  ["不要", "búyào", "¡no!; no debes", "不要喝冷水。", "Búyào hē lěng shuǐ.", "No bebas agua fría."],
  ["人工智能", "réngōng zhìnéng", "inteligencia artificial (IA)", "我们讨论了人工智能在教育中的应用。", "Wǒmen tǎolùn le réngōng zhìnéng zài jiàoyù zhōng de yìngyòng.", "Hablamos de las aplicaciones de la inteligencia artificial en la educación."],
  ["谁", "shéi/shuí", "quién", "谁在那儿？", "Shéi zài nàr?", "¿Quién está ahí?"],
  ["双重", "shuāngchóng", "partícula de ejemplo con un significado muy largo; doble; que se da dos veces", "我们可以在二月二十八日三时左右见面吗？", "Wǒmen kěyǐ zài Èryuè èrshíbā rì sān shí zuǒyòu jiànmiàn ma?", "¿Podemos vernos el 28 de febrero alrededor de las tres?"],
];

const lessonOfRows = (title: string, rows: typeof BENCH_PINYIN): Lesson => ({
  title,
  componentMeanings: {},
  items: rows.map(([hanzi, pinyin, es, zh, py, tr]) => ({
    word: { hanzi, hsk: 2, senses: [{ pinyin, category: "ejemplo", meaning: { es, en: es }, sentences: [{ zh, pinyin: py, es: tr, en: tr }] }] },
    senseIndex: 0,
    characters: [],
  })),
});

export const benchPinyinLesson = () => lessonOfRows("Pinyin", BENCH_PINYIN);

/** `?p=tonos-largas`: de una a cuatro sílabas, neutro, erhua, 一 y 不, y dos con otra palabra real en otro tono (买, 水). */
const BENCH_TONES: typeof BENCH_PINYIN = [
  ["买", "mǎi", "comprar", "我想买一本书。", "Wǒ xiǎng mǎi yì běn shū.", "Quiero comprar un libro."],
  ...BENCH_PINYIN,
  ["一起", "yìqǐ", "juntos", "我们一起去吧。", "Wǒmen yìqǐ qù ba.", "Vamos juntos."],
  ["水", "shuǐ", "agua", "我想喝水。", "Wǒ xiǎng hē shuǐ.", "Quiero beber agua."],
];
/** `?p=parejas-largas`: una sola ronda de siete (el significado que sobra sale del catálogo), con lo más largo que hay. */
export const benchPairsLongLesson = () => lessonOfRows("Parejas", [
  ...BENCH_PINYIN.filter(([hanzi]) => ["眼睛", "一点儿", "人工智能", "双重"].includes(hanzi)),
  ["把", "bǎ", "partícula que adelanta el objeto; clasificador para objetos con mango", "请把门关上。", "Qǐng bǎ mén guānshang.", "Cierra la puerta, por favor."],
  ["好看", "hǎokàn", "bonito; que se ve bien; interesante (un libro o una película)", "她好看吗？", "Tā hǎokàn ma?", "¿Es guapa?"],
  ["买", "mǎi", "comprar", "我去买！", "Wǒ qù mǎi!", "¡Yo voy a comprarlo!"],
]);
export const benchToneLesson = () => lessonOfRows("Tonos", BENCH_TONES);

/** `?p=sonidos-largas`: de una a cuatro sílabas, con dos lecturas (谁), erhua, significados largos y oraciones de dos renglones. */
export const benchSoundsLesson = () => lessonOfRows("¿Cómo se lee?", [
  ...BENCH_PINYIN,
  ["环境", "huánjìng", "ambiente", "它们对环境一点都没有影响。", "Tāmen duì huánjìng yìdiǎn dōu méiyǒu yǐngxiǎng.", "No tienen ningún impacto sobre el ambiente."],
  ["不好意思", "bù hǎoyìsi", "disculpa (por algo leve); sentir vergüenza", "真不好意思，让你等了这么长时间。", "Zhēn bù hǎoyìsi, ràng nǐ děng le zhème cháng shíjiān.", "Disculpa por hacerte esperar tanto tiempo."],
  ["大熊猫", "dàxióngmāo", "oso panda (Ailuropoda melanoleuca)", "大熊猫很可爱。", "Dàxióngmāo hěn kě'ài.", "El panda gigante es muy tierno."],
  ["吗", "ma", "partícula de pregunta", "你好吗？", "Nǐ hǎo ma?", "¿Cómo estás?"],
  ["买", "mǎi", "comprar", "我去买！", "Wǒ qù mǎi!", "¡Yo voy a comprarlo!"],
]);
