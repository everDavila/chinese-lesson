import assert from "node:assert/strict";
import { test } from "node:test";
import { allGrammarItems } from "../../src/lib/grammar-practice.ts";
import { normalize } from "../../src/lib/grammar-check.ts";
import { closestAnswer, diffTitle, isMarkable, sentenceDiff, type Change } from "../../src/lib/sentence-diff.ts";

const title = (typed: string, answer: string, hint = "") => diffTitle(sentenceDiff(typed, answer, hint).changes);
const apply = (typed: string, changes: readonly Change[]) => {
  const chars = Array.from(normalize(typed));
  for (const { at, del, ins } of [...changes].reverse()) {
    assert.equal(chars.slice(at, at + del.length).join(""), del);
    chars.splice(at, del.length, ...Array.from(ins));
  }
  return chars.join("");
};

test("dice qué sobra, qué falta, qué se cambia y qué se mueve", () => {
  assert.equal(title("我的老师是很好", "我的老师很好。"), "Sobra 是");
  assert.equal(title("我买两个杯子", "我买了两个杯子。"), "Falta 了");
  assert.equal(title("我昨天不去学校。", "我昨天没去学校。"), "Va 没, no 不");
  assert.equal(title("都我们是朋友", "我们都是朋友。"), "都 va en otro sitio");
  assert.equal(title("我学习中文在家", "我在家学习中文。"), "在家 va en otro sitio");
});

test("si hay dos maneras de contar el cambio de orden, señala la pieza que se practica", () => {
  assert.equal(title("我爸爸和我妈妈是都老师", "我爸爸和我妈妈都是老师。", "Usa 都"), "都 va en otro sitio");
});

test("sin cambios no hay título ni marcas, y con casi todo distinto tampoco se marca", () => {
  const same = sentenceDiff("请坐", "请坐。");
  assert.deepEqual(same.changes, []);
  assert.equal(isMarkable("请坐", same), false);
  assert.equal(isMarkable("你好", closestAnswer("你好", ["我想去中国。"])), false);
});

test("compara con la respuesta más cercana", () => {
  assert.equal(closestAnswer("昨天我没去学校了", ["我昨天没去学校。", "昨天我没去学校。"]).answer, "昨天我没去学校。");
});

test("con el material real: aplicar los cambios da la respuesta, y cada respuesta trae su pinyin", () => {
  const items = allGrammarItems();
  for (const { prompt } of items) {
    assert.equal(prompt.pinyin?.length, prompt.answers.length, prompt.id);
    prompt.pinyin?.forEach((p, i) => {
      const syllables = p.normalize("NFD").replace(/u\u0308/gi, "v").replace(/\p{M}/gu, "").match(/[aeiouv]+/gi)?.length;
      assert.equal(syllables, Array.from(normalize(prompt.answers[i])).length, p);
    });
    for (const other of items) for (const typed of other.prompt.answers) {
      const d = closestAnswer(typed, prompt.answers, prompt.hint);
      assert.equal(apply(typed, d.changes), normalize(d.answer));
    }
  }
});
