import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildEntries } from "../../src/lib/practice-sentences.ts";
import { heardTexts, judgeHeard, pickSpeakWords, speakableWords } from "../../src/lib/speak-word.ts";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const dict = json("data/characters.json") as Record<string, { pinyin?: string[] }>;
const readings = (c: string) => dict[c]?.pinyin ?? [];
const entries = buildEntries([1, 2, 3].map((level) => ({
  level,
  words: json(`contenido/hsk3-level${level}.json`).words,
  meanings: json(`contenido/significados-hsk${level}-sin-curar.json`).meanings,
  examples: json(`contenido/ejemplos-hsk${level}-curados-codex.json`).examples,
})));
const word = (hanzi: string, pinyin: string) => ({ hanzi, pinyin });

test("cada nivel da de sobra palabras de dos sílabas o más, sin repetir y con su frase", () => {
  for (const level of [1, 2, 3]) {
    const words = speakableWords(entries, level);
    assert.ok(words.length >= 50, `HSK ${level}: ${words.length}`);
    assert.equal(new Set(words.map((w) => w.hanzi)).size, words.length);
    for (const w of words) assert.ok([...w.hanzi].length >= 2 && w.zh.includes(w.hanzi) && w.meaning);
  }
});

test("la tanda es de 10, del nivel pedido, y cambia con la semilla", () => {
  const a = pickSpeakWords(entries, 2, 10, 1);
  assert.equal(a.length, 10);
  assert.ok(a.every((w) => w.level === 2));
  assert.notDeepEqual(a, pickSpeakWords(entries, 2, 10, 2));
});

test("se entiende la palabra exacta, con algo alrededor, repetida o con homófonos del mismo tono", () => {
  const friend = word("朋友", "péngyou");
  for (const t of ["朋友。", "朋友啊。", "朋友，朋友。"]) assert.equal(judgeHeard([t], friend, readings).status, "understood");
  assert.equal(judgeHeard(["同事"], word("同事", "tóngshì"), readings).status, "understood");
  assert.equal(judgeHeard(["是件"], word("事件", "shìjiàn"), readings).status, "understood");
});

test("otra palabra se muestra con su lectura, también si solo cambia el tono", () => {
  assert.deepEqual(judgeHeard(["实践。"], word("时间", "shíjiān"), readings), { status: "other", hanzi: "实践", pinyin: "shí jiàn" });
  assert.deepEqual(judgeHeard(["Hello."], word("时间", "shíjiān"), readings), { status: "other", hanzi: "", pinyin: "" });
});

test("los números llegan en cifras y en letras: vale cualquiera de las dos escrituras", () => {
  const texts = heardTexts({ RecognitionStatus: "Success", NBest: [{ Display: "20。", Lexical: "二十" }] });
  assert.equal(judgeHeard(texts, word("二十", "èrshí"), readings).status, "understood");
});

test("sin texto, no cuenta", () => {
  assert.deepEqual(judgeHeard(heardTexts({ NBest: [{ Display: "。" }] }), word("朋友", "péngyou"), readings), { status: "silence" });
  assert.deepEqual(heardTexts(null), []);
});
