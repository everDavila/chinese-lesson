import assert from "node:assert/strict";
import { test } from "node:test";
import { allRight, gradeTones, toneItem } from "../../src/lib/tone-quiz.ts";

const item = (hanzi: string, pinyin: string) => toneItem({ id: "x", hanzi, meaning: "m", pinyin });

test("sílabas sin tono y la respuesta por sílaba", () => {
  const it = item("朋友", "péngyou");
  assert.deepEqual(it?.syllables, ["peng", "you"]);
  assert.deepEqual(it?.answer, [2, 5]);
});

test("conserva la ü sin marca", () => {
  assert.deepEqual(item("绿", "lǜ")?.syllables, ["lü"]);
  assert.deepEqual(item("绿", "lǜ")?.answer, [4]);
});

test("descarta lo que engañaría al oído", () => {
  assert.equal(item("你好", "nǐhǎo"), null); // 3-3: el primero suena como 2
  assert.equal(item("不是", "búshì"), null);
  assert.equal(item("一起", "yìqǐ"), null);
  assert.equal(item("", ""), null);
  assert.equal(item("五个字的词语", "wǔgèzìdecíyǔ"), null); // más de 4 sílabas
});

test("un 3 junto a otro tono sí sirve; 3-3 en cualquier punto no", () => {
  assert.equal(item("美好的", "měihǎode"), null);
  assert.ok(item("买书", "mǎishū"));
});

test("corrección por sílaba", () => {
  assert.deepEqual(gradeTones([2, 5], [2, 1]), [true, false]);
  assert.deepEqual(gradeTones([2, 5], [2, null]), [true, false]);
  assert.equal(allRight([true, true]), true);
  assert.equal(allRight([true, false]), false);
  assert.equal(allRight([]), false);
});
