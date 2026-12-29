import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildQuestions as buildListen, buildQuestionsFor as listenFor, distinct, MIN_TILES, OPTION_COUNT } from "../../src/lib/listen-sentence.ts";
import { seededRng } from "../../src/lib/pairing.ts";
import { comparePhrase, keyWord } from "../../src/lib/sentence-compare.ts";
import { saySame, SENTENCE_TWINS } from "../../src/lib/sentence-twins.ts";
import { buildEntries, entriesOfLesson, type SentenceEntry, type SourceLevel } from "../../src/lib/practice-sentences.ts";
import { buildQuestions as buildType, buildQuestionsFor as typeFor, charNote, fillForced, indexSyllables, judgeTyped, MAX_OPTIONS, splitTyped, syllablesOf, typedForm, undoPick } from "../../src/lib/type-word.ts";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const sources: SourceLevel[] = [1, 2, 3].map((level) => ({
  level,
  words: json(`contenido/hsk3-level${level}.json`).words,
  meanings: json(`contenido/significados-hsk${level}-sin-curar.json`).meanings,
  examples: json(`contenido/ejemplos-hsk${level}-curados-codex.json`).examples,
}));
const pool = buildEntries(sources);
const index = indexSyllables(sources.flatMap((s) => s.words.flatMap((w) => [...w.hanzi])), json("data/characters.json"));

const entry = (tiles: string[], es: string): SentenceEntry => ({ id: "n", level: 1, hanzi: tiles[0], pinyin: "", meaning: "", zh: `${tiles.join("")}。`, zhPinyin: "", es, tiles });

test("la palabra sale como palabra en su frase, no dentro de otra", () => {
  const mini = buildEntries([{
    level: 1,
    words: [{ hanzi: "本", pinyin: "běn" }, { hanzi: "日本", pinyin: "Rìběn" }],
    meanings: [],
    examples: [{ hanzi: "本", sentences: [{ zh: "我去日本。", pinyin: "Wǒ qù Rìběn.", es: "Voy a Japón." }, { zh: "我有三本书。", pinyin: "Wǒ yǒu sān běn shū.", es: "Tengo tres libros." }] }],
  }]);
  assert.deepEqual(mini.map((e) => e.zh), ["我有三本书。"]);
});

test("cambiar solo el pronombre no distingue dos frases; cambiar la hora sí", () => {
  assert.equal(distinct(entry(["他", "七", "点", "起床"], "Se levanta a las siete."), entry(["她", "七", "点", "起床"], "Ella se levanta a las siete.")), false);
  assert.equal(distinct(entry(["他", "七", "点", "起床"], "Se levanta a las siete."), entry(["我", "六", "点", "半", "回来"], "Vuelvo a las seis y media.")), true);
});

test("dos traducciones casi iguales no van juntas aunque el chino cambie", () => {
  assert.equal(distinct(entry(["我", "高兴"], "Estoy muy contento hoy."), entry(["我", "快乐"], "Hoy estoy muy contento.")), false);
});

for (const level of [1, 2, 3]) {
  test(`HSK ${level}: hay de sobra para tandas distintas de «Escucha la frase» y todas cumplen las reglas`, () => {
    const all = buildListen(pool, level, Infinity, seededRng(level));
    assert.ok(all.length >= 100, `solo ${all.length}`);
    assert.equal(new Set(all.map((q) => q.card.hanzi)).size, all.length);
    for (const { card, options } of all) {
      assert.ok(card.level === level && card.tiles.length >= MIN_TILES);
      assert.equal(options.length, OPTION_COUNT);
      assert.equal(new Set(options.map((o) => o.es)).size, OPTION_COUNT, card.zh);
      assert.equal(options.filter((o) => o.zh === card.zh).length, 1);
    }
  });

  test(`HSK ${level}: «Teclea la palabra» se puede acertar siempre`, () => {
    const all = buildType(pool, level, Infinity, index, seededRng(level));
    assert.ok(all.length >= 100, `solo ${all.length}`);
    for (const q of all) {
      assert.equal(q.before + q.card.hanzi + q.after, q.card.zh);
      assert.ok(!(q.before + q.after).includes(q.card.hanzi), "la palabra se delataría");
      assert.equal(judgeTyped(q.card.pinyin.split("/")[0], q), "sound", q.card.hanzi);
      q.syllables.forEach((s, i) => {
        assert.equal(s.options.filter((c) => c === [...q.card.hanzi][i]).length, 1);
        assert.ok(s.options.length <= MAX_OPTIONS);
      });
    }
  });
}

test("«Frases»: las que dicen lo mismo no salen juntas, y las que separa una palabra sí pueden", () => {
  const find = (zh: string) => pool.find((e) => e.zh === zh);
  assert.equal(SENTENCE_TWINS.length, 27);
  for (const [a, b] of SENTENCE_TWINS) {
    const [x, y] = [find(a), find(b)];
    // Si una frase cambia en contenido/, su pareja deja de valer aquí: hay que actualizar la lista.
    assert.ok(x && y, `${a} | ${b}`);
    assert.ok(!distinct(x, y) && !distinct(y, x), `${a} | ${b}`);
  }
  assert.ok(distinct(find("春天快来了。")!, find("春天到了。")!));

  const twins = [...new Set(SENTENCE_TWINS.flat())].map((zh) => [find(zh)!]);
  // Con un catálogo de solo dos gemelas y otras dos frases, la vía al azar tendría que juntarlas si no las mirase.
  const small = ["天好像要下雨了。", "天快要下雨了。", "我渴了，想喝水。", "书在桌子上面。"].map((zh) => find(zh)!);
  for (let seed = 0; seed < 40; seed++) {
    const made = [...listenFor(twins, pool, seededRng(seed)), ...listenFor([[small[0]]], small, seededRng(seed))];
    assert.equal(made.length, twins.length + 1);
    for (const { options } of made) for (const a of options) for (const b of options) assert.ok(!saySame(a.zh, b.zh), `${a.zh} | ${b.zh}`);
  }
});

test("una tanda trae justo las pedidas y cambia con la semilla", () => {
  const ids = (seed: number) => buildListen(pool, 1, 10, seededRng(seed)).map((q) => q.card.id);
  assert.equal(ids(1).length, 10);
  assert.deepEqual(ids(1), ids(1));
  assert.notDeepEqual(ids(1), ids(2));
});

test("typedForm deja lo que se teclea", () => {
  assert.equal(typedForm("Xī'ān"), "xian");
  assert.equal(typedForm("lǜ sè"), "lvse");
  assert.equal(typedForm("nü3"), "nv");
  assert.equal(typedForm("péng you "), "pengyou");
});

test("el 儿 del erhua se teclea «r»; el de 女儿 es su propia sílaba", () => {
  const typed = (hanzi: string, pinyin: string) => syllablesOf(hanzi, pinyin, index, seededRng(1))?.map((s) => s.typed);
  assert.deepEqual(typed("玩儿", "wánr"), ["wan", "r"]);
  assert.deepEqual(typed("一点儿", "yìdiǎnr"), ["yi", "dian", "r"]);
  assert.deepEqual(typed("好玩儿", "hǎowánr"), ["hao", "wan", "r"]);
  assert.deepEqual(typed("哪儿", "nǎr"), ["na", "r"]);
  assert.deepEqual(typed("谁", "shéi/shuí"), ["shei"]);
  assert.equal(typed("朋友", "péng"), undefined);
  assert.deepEqual(syllablesOf("女儿", "nǚ'ér", index, seededRng(1))?.map((s) => s.typed), ["nv", "er"]);
});

test("una sílaba con un solo carácter se rellena sola, y deshacer vuelve a la última elección real", () => {
  const syl = (...options: string[]) => ({ typed: "", options });
  const word = [syl("朋"), syl("有", "友"), syl("们")];
  assert.deepEqual(fillForced([], word), ["朋"]);
  assert.deepEqual(fillForced(["朋", "友"], word), ["朋", "友", "们"]);
  assert.deepEqual(undoPick(["朋", "友"], word), ["朋"]);
  assert.deepEqual(undoPick(["朋"], word), ["朋"]);
});

test("judgeTyped: palabra en chino, pinyin o ninguna", () => {
  const q = { card: { ...entry(["起飞"], ""), hanzi: "起飞", pinyin: "qǐfēi" } };
  assert.equal(judgeTyped("起飞", q), "word");
  assert.equal(judgeTyped("Qi fei", q), "sound");
  assert.equal(judgeTyped("qǐfēi", q), "sound");
  assert.equal(judgeTyped("起非", q), "wrong");
  assert.equal(judgeTyped("feiqi", q), "wrong");
  const who = { card: { ...q.card, hanzi: "谁", pinyin: "shéi/shuí" } };
  assert.deepEqual(["shei", "shui", "sheishui"].map((t) => judgeTyped(t, who)), ["sound", "sound", "wrong"]);
});

// En Practicar: una palabra sin pregunta no avanzaría nunca y volvería en cada tanda.
const lexicon = new Set(sources.flatMap((s) => s.words.map((w) => w.hanzi)));
const itemOf = (hanzi: string, hsk: number, pinyin: string, sentences: { zh: string; pinyin: string; es: string }[]) => ({ senseId: `${hsk}-${hanzi}-${pinyin}`, senseIndex: 0, characters: [], word: { hanzi, hsk, senses: [{ pinyin, category: "", meaning: { es: "x", en: "" }, sentences: sentences.map((s) => ({ ...s, en: "" })) }] } });

test("Practicar: cada palabra de HSK 1-3 con frases tiene su pregunta en los dos ejercicios, en orden y con su id", () => {
  for (const { level, words, examples } of sources) {
    const items = words.flatMap((w) => {
      const sentences = examples.find((e) => e.hanzi === w.hanzi)?.sentences;
      return sentences?.length ? [itemOf(w.hanzi, level, w.pinyin, sentences)] : [];
    });
    for (let i = 0; i < items.length; i += 10) {
      const batch = items.slice(i, i + 10);
      const entries = entriesOfLesson({ items: batch }, lexicon);
      const ids = batch.map((it) => it.senseId);
      const listen = listenFor(entries, [...pool, ...entries.flat()], seededRng(i));
      assert.deepEqual(listen.map((q) => q.card.id), ids);
      for (const { card, options } of listen) {
        assert.equal(new Set(options.map((o) => o.es)).size, OPTION_COUNT, card.zh);
        assert.equal(options.filter((o) => o.zh === card.zh).length, 1, card.zh);
      }
      const type = typeFor(entries, index, seededRng(i));
      assert.deepEqual(type.map((q) => q.card.id), ids);
      for (const { card, before, after, syllables } of type) {
        assert.ok(!before.includes(card.hanzi) && !after.includes(card.hanzi), card.zh);
        assert.equal(syllables.length, [...card.hanzi].length);
        assert.ok(syllables.every((s, k) => s.options.includes([...card.hanzi][k])));
      }
    }
  }
});

test("Practicar: sin frases no hay pregunta, y la palabra repetida se tapa entera", () => {
  const twice = itemOf("一边", 3, "yìbiān", [{ zh: "他一边听歌一边写字。", pinyin: "Tā yìbiān tīng gē yìbiān xiězì.", es: "Escribe mientras oye música." }]);
  const entries = entriesOfLesson({ items: [itemOf("唉", 5, "āi", []), twice] }, lexicon);
  assert.equal(listenFor(entries, pool, seededRng(1)).length, 1);
  const [q, ...rest] = typeFor(entries, index, seededRng(1));
  assert.equal(rest.length, 0);
  assert.deepEqual([q.before, q.after], ["他", "听歌＿＿写字。"]);
});

test("«Frases»: al comparar, en tinta solo lo que cambia, y nunca se pierde una letra", () => {
  const near = (what: string, py: string) => ({ zh: `这附近有${what}吗？`, zhPinyin: `Zhè fùjìn yǒu ${py} ma?`, tiles: ["这", "附近", "有", what, "吗"] });
  const { zh, pinyin } = comparePhrase(near("超市", "chāoshì"), near("医院", "yīyuàn"));
  assert.deepEqual(zh.filter((p) => p.ink).map((p) => p.text), ["超市"]);
  assert.deepEqual(pinyin.filter((p) => p.ink).map((p) => p.text), ["chāoshì"]);
  const whole = comparePhrase({ ...near("超市", "chāoshì"), tiles: [] }, near("医院", "yīyuàn"));
  assert.ok(whole.zh.length === 1 && whole.zh[0].ink);
  const text = (parts: { text: string }[]) => parts.map((p) => p.text).join("");
  for (const level of [1, 2, 3]) for (const { card, options } of buildListen(pool, level, 200, seededRng(level))) for (const o of options) {
    if (o.zh === card.zh) { assert.equal(o.key, undefined); continue; }
    for (const [a, b] of [[card, o], [o, card]]) {
      const c = comparePhrase(a, b);
      assert.equal(text(c.zh), a.zh);
      assert.equal(text(c.pinyin), a.zhPinyin);
    }
    if (o.key) assert.ok(card.tiles.includes(o.key.hanzi) && !o.tiles.includes(o.key.hanzi), card.zh);
  }
});

test("«Frases»: la palabra clave dice solo una acepción que se lee en la traducción", () => {
  const meanings: Record<string, string> = { 花: "flor; gastar", 什么: "qué", 超市: "supermercado" };
  const key = (hanzi: string, es: string, other: string, tiles: string[] = []) => keyWord([hanzi], { es }, { es: other, tiles }, (h) => meanings[h]);
  assert.deepEqual(key("花", "Gasté mucho dinero.", "Tengo dinero."), { hanzi: "花", meaning: "gastar" });
  assert.equal(key("什么", "A la hora que quieras venir, ven.", "Ven a ver."), null);
  assert.equal(key("超市", "¿Hay un supermercado?", "El supermercado cerró."), null);
  assert.equal(key("超市", "¿Hay un supermercado?", "¿Hay un hospital?", ["超市"]), null);
});

test("«Teclear»: señala solo la sílaba que falló", () => {
  const split = (typed: string, ...want: string[]) => splitTyped(typed, want.map((t) => ({ typed: t }))).map((p) => `${p.text}${p.right ? "+" : "-"}`);
  assert.deepEqual(split("jiutian", "jiu", "dian"), ["jiu+", "tian-"]);
  assert.deepEqual(split("Jiǔ diàn", "jiu", "dian"), ["jiu+", "dian+"]);
  assert.deepEqual(split("jiaosi", "jiao", "shi"), ["jiao+", "si-"]);
  assert.deepEqual(split("tushugan", "tu", "shu", "guan"), ["tu+", "shu+", "gan-"]);
  assert.deepEqual(split("nüer", "nv", "er"), ["nv+", "er+"]);
  assert.deepEqual(split("jiu", "jiu", "dian"), ["jiu+", "-"]);
  assert.deepEqual(split("hotel", "jiu", "dian"), ["hotel-"]);
  assert.deepEqual(split("x".repeat(40), "jiu", "dian"), ["x".repeat(40) + "-"]);
});

test("«Teclear»: qué es el carácter elegido, con el sonido que toca", () => {
  const words = [{ hanzi: "就", pinyin: "jiù", meaning: "enseguida; entonces" }, { hanzi: "了", pinyin: "le", meaning: "partícula" }, { hanzi: "酒店", pinyin: "jiǔdiàn", meaning: "hotel" }, { hanzi: "饭店", pinyin: "fàndiàn", meaning: "restaurante" }, { hanzi: "了解", pinyin: "liǎojiě", meaning: "entender" }, { hanzi: "只", pinyin: "zhǐ", meaning: "solo" }, { hanzi: "只", pinyin: "zhī", meaning: "clasificador" }];
  assert.deepEqual(charNote("就", "jiu", "酒店", words, ["jiù"]), { pinyin: "jiù", meaning: "enseguida" });
  assert.deepEqual(charNote("店", "dian", "酒店", words, ["diàn"]), { pinyin: "diàn", word: { hanzi: "饭店", meaning: "restaurante" } });
  assert.deepEqual(charNote("了", "liao", "聊", words, ["le", "liǎo"]), { pinyin: "liǎo", word: { hanzi: "了解", meaning: "entender" } });
  assert.deepEqual(charNote("典", "dian", "酒店", words, ["diǎn"]), { pinyin: "diǎn" });
  assert.equal(charNote("典", "dian", "酒店", words, []), null);
});
