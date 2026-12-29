import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, currentTone, judgePinyin, setLastTone, typePinyin, wordUnits } from "../../src/lib/pinyin-answer.ts";

const judge = (typed: string, hanzi: string, pinyin: string) => judgePinyin(typed, { hanzi, pinyin });
const verdict = (typed: string, hanzi: string, pinyin: string) => judge(typed, hanzi, pinyin).verdict;
const marked = (typed: string, hanzi: string, pinyin: string) => judge(typed, hanzi, pinyin).syllables.filter((s) => s.state === "wrong").map((s) => s.zh).join("");

test("los números y la v se vuelven marcas y ü al escribir", () => {
  for (const [typed, shown] of [["ni3hao3", "nǐhǎo"], ["Ni3 Hao3", "nǐ hǎo"], ["lv4", "lǜ"], ["ren4shi5", "rènshi"], ["nv3er2", "nǚér"], ["xi1an1", "xīān"], ["yi4dianr3", "yìdiǎnr"], ["3", ""], ["nǐ", "nǐ"]]) {
    assert.equal(typePinyin(typed), shown, typed);
  }
});

test("los botones ponen, cambian y quitan el tono de la última sílaba", () => {
  assert.equal(setLastTone("yǎnjing", 1), "yǎnjīng");
  assert.equal(setLastTone("yǎnjīng", 5), "yǎnjing");
  assert.equal(setLastTone("nǚer", 2), "nǚér");
  assert.equal(currentTone("nǐ"), 3);
  assert.equal(currentTone("hao"), 5);
  assert.equal(currentTone("yìdiǎnr"), 3);
  for (const none of ["", "zh", "nǐ ", "nǐh"]) assert.equal(currentTone(none), null, none);
});

test("con marcas, con números, con espacios o con apóstrofo es lo mismo", () => {
  for (const [typed, hanzi, pinyin] of [["nǐhǎo", "你好", "nǐhǎo"], ["ni3 hao3", "你好", "nǐhǎo"], ["xi1an1", "西安", "Xī'ān"], ["nv3er2", "女儿", "nǚ’ér"], ["nǚ'ér", "女儿", "nǚ’ér"], ["ke3ai4", "可爱", "kě’ài"], ["hong2lv4deng1", "红绿灯", "hóng-lǜdēng"], ["di4yi1", "第一", "dì-yī"], ["ren4shi", "认识", "rènshi"], ["ng4", "嗯", "ǹg"], ["yi4dian3r", "一点儿", "yìdiǎnr"], ["gu4i", "贵", "guì"]]) {
    assert.equal(verdict(typed, hanzi, pinyin), "right", hanzi);
  }
});

test("cada sílaba lleva sus caracteres, también con erhua", () => {
  assert.deepEqual(wordUnits("一点儿", "yìdiǎnr"), [{ zh: "一", pinyin: "yì" }, { zh: "点儿", pinyin: "diǎnr" }]);
  assert.deepEqual(wordUnits("女儿", "nǚ’ér").map((u) => u.zh), ["女", "儿"]);
  assert.deepEqual(wordUnits("西安", "Xī'ān").map((u) => u.pinyin), ["Xī", "ān"]);
  assert.deepEqual(wordUnits("氵", "sān diǎn shuǐ").map((u) => u.zh), ["", "", ""]);
});

test("marca solo la sílaba que falló y dice qué tenía", () => {
  const cases = [
    ["yan3jing1", "眼睛", "yǎnjing", "tones", "睛", "睛 no lleva tono aquí: es neutro, jing."],
    ["yan2jing", "眼睛", "yǎnjing", "tones", "眼", "眼 va en 3.er tono, no en 2.º."],
    ["shu", "书", "shū", "tones", "书", "Falta el tono de 书: es shū, 1.er tono."],
    ["chu1zhu1che1", "出租车", "chūzūchē", "wrong", "租", "租 se escribe zū, no zhū."],
    ["nu3er2", "女儿", "nǚ’ér", "wrong", "女", "女 se escribe nǚ, no nǔ. La ü se escribe con la v."],
    ["chu1che1", "出租车", "chūzūchē", "wrong", "租", "Falta 租: es zū."],
    ["zzzzzzzzzzzz", "茶", "chá", "wrong", "茶", "茶 se escribe chá."],
  ];
  for (const [typed, hanzi, pinyin, v, wrong, why] of cases) {
    const r = judge(typed, hanzi, pinyin);
    assert.deepEqual([r.verdict, marked(typed, hanzi, pinyin), r.why], [v, wrong, why], typed);
  }
});

test("一 y 不 valen con su tono propio, y se dice cómo suenan ahí", () => {
  const r = judge("yi1dian3r", "一点儿", "yìdiǎnr");
  assert.equal(r.verdict, "right");
  assert.deepEqual(r.syllables.map((s) => s.state), ["alone", "right"]);
  assert.equal(r.why, "一 sola es yī; aquí, delante de 点, suena yì. Las dos valen.");
  assert.equal(judge("bu4yao4", "不要", "búyào").why, "不 sola es bù; aquí, delante de 要, suena bú. Las dos valen.");
  assert.equal(judge("dui4bu4qi3", "对不起", "duìbuqǐ").why, "不 sola es bù; aquí suena neutro, bu. Las dos valen.");
  assert.equal(judge("yi4dian3r", "一点儿", "yìdiǎnr").why, "");
  // Otro tono sigue siendo un fallo, y no vale para otros caracteres.
  for (const [typed, hanzi, pinyin] of [["yi3dian3r", "一点儿", "yìdiǎnr"], ["di4yi4", "第一", "dì-yī"], ["yi1si5", "意思", "yìsi"]]) assert.equal(verdict(typed, hanzi, pinyin), "tones", typed);
});

test("con dos lecturas vale cualquiera, y se nombra la otra", () => {
  assert.deepEqual([judge("shei2", "谁", "shéi/shuí").verdict, judge("shei2", "谁", "shéi/shuí").why], ["right", "También se lee shuí."]);
  assert.equal(verdict("shui2", "谁", "shéi/shuí"), "right");
  assert.equal(judge("shui3", "谁", "shéi/shuí").why, "谁 va en 2.º tono, no en 3.er. También se lee shéi.");
  assert.equal(verdict("/", "谁", "shéi/shuí"), "wrong");
  assert.equal(verdict("   ", "你好", "nǐhǎo"), "wrong");
});

test("las preguntas omiten repetidos y palabras sin pinyin", () => {
  const c = (id: string, hanzi: string, pinyin: string) => ({ id, hanzi, pinyin, meaning: "x" });
  assert.deepEqual(buildQuestions([c("a", "你", "nǐ"), c("b", "你", "nǐ"), c("c", "好", "")]).map((q) => q.id), ["a"]);
});
