import assert from "node:assert/strict";
import { test } from "node:test";
import { allRight, gradeTones, indexMonosyllables, toneItem, toneTwins, toneWhy } from "../../src/lib/tone-quiz.ts";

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
  assert.equal(item("不是", "bùshì"), null); // suena búshì
  assert.equal(item("一月", "yīyuè"), null); // un ordinal: no se puede saber por escrito
  assert.equal(item("嗯", "ǹg"), null);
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

test("一 y 不 entran si están escritos como suenan", () => {
  for (const [hanzi, pinyin, tones] of [["一起", "yìqǐ", "43"], ["一样", "yíyàng", "24"], ["不要", "búyào", "24"], ["不同", "bù tóng", "42"], ["对不起", "duìbuqǐ", "453"], ["一", "yī", "1"], ["第一", "dì-yī", "41"], ["一点儿", "yìdiǎnr", "43"]] as const) {
    assert.equal(item(hanzi, pinyin)?.answer.join(""), tones, hanzi);
  }
});

test("el erhua no pierde la r y de dos lecturas se pregunta la primera", () => {
  assert.deepEqual(item("一点儿", "yìdiǎnr")?.syllables, ["yi", "dianr"]);
  assert.deepEqual(item("谁", "shéi/shuí")?.answer, [2]);
});

test("el porqué nombra solo lo que falló", () => {
  const why = (hanzi: string, pinyin: string, given: (1 | 2 | 3 | 4 | 5)[]) => toneWhy(item(hanzi, pinyin)!, given);
  assert.equal(why("眼睛", "yǎnjing", [3, 5]), "");
  assert.equal(why("眼睛", "yǎnjing", [3, 1]), "睛 no lleva tono aquí: es neutro, jing.");
  assert.equal(why("买", "mǎi", [4]), "买 va en 3.er tono, no en 4.º.");
  assert.equal(why("水", "shuǐ", [5]), "水 sí lleva tono: es shuǐ, 3.er tono.");
  assert.equal(why("一起", "yìqǐ", [1, 3]), "一 sola es yī; aquí, delante de 起, suena yì.");
  assert.equal(why("一起", "yìqǐ", [2, 3]), "一 va en 4.º tono, no en 2.º.");
  assert.equal(why("对不起", "duìbuqǐ", [4, 4, 3]), "不 sola es bù; aquí suena neutro, bu.");
});

test("la otra palabra: real, de una sílaba y con una sola lectura", () => {
  const w = (hanzi: string, pinyin: string, meaning = "m; n") => ({ hanzi, pinyin, meaning });
  const index = indexMonosyllables([w("卖", "mài", "vender; traicionar"), w("迈", "mài"), w("和", "hé"), w("只", "zhī"), w("只", "zhǐ"), w("书", "shū"), w("朋友", "péngyou")]);
  const twins = toneTwins([item("买", "mǎi")!, { ...item("喝", "hē")!, id: "y" }, { ...item("吗", "ma")!, id: "z" }], index);
  assert.deepEqual(twins, { x: { 4: { hanzi: "卖", pinyin: "mài", meaning: "vender" } } });
});
