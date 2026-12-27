import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildQuestions as buildListen, distinct, MIN_TILES, OPTION_COUNT } from "../../src/lib/listen-sentence.ts";
import { seededRng } from "../../src/lib/pairing.ts";
import { buildEntries, type SentenceEntry, type SourceLevel } from "../../src/lib/practice-sentences.ts";
import { buildQuestions as buildType, fillForced, indexSyllables, judgeTyped, MAX_OPTIONS, syllablesOf, typedForm, undoPick } from "../../src/lib/type-word.ts";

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
      assert.equal(judgeTyped(q.card.pinyin, q), "sound", q.card.hanzi);
      q.syllables.forEach((s, i) => {
        assert.equal(s.options.filter((c) => c === [...q.card.hanzi][i]).length, 1);
        assert.ok(s.options.length <= MAX_OPTIONS);
      });
    }
  });
}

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

test("el erhua no tiene una sílaba por carácter: se omite", () => {
  assert.equal(syllablesOf("玩儿", "wánr", index, seededRng(1)), null);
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
  const q = { card: { ...entry(["起飞"], ""), hanzi: "起飞" }, syllables: [{ typed: "qi", options: [] }, { typed: "fei", options: [] }] };
  assert.equal(judgeTyped("起飞", q), "word");
  assert.equal(judgeTyped("Qi fei", q), "sound");
  assert.equal(judgeTyped("qǐfēi", q), "sound");
  assert.equal(judgeTyped("起非", q), "wrong");
  assert.equal(judgeTyped("feiqi", q), "wrong");
});
