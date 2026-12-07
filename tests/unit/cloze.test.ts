import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, buildQuestions, pickSentence, type ClozeCard } from "../../src/lib/cloze.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const card = (id: string, hanzi: string, ...zh: string[]): ClozeCard => ({
  id,
  hanzi,
  pinyin: id,
  meaning: id,
  sentences: zh.map((s, i) => ({ zh: s, pinyin: "", es: "", master: s.startsWith("*") && i >= 0 })).map((s) => ({ ...s, zh: s.zh.replace(/^\*/, "") })),
});

test("blank parte la frase por la palabra", () => {
  assert.deepEqual(blank("我喜欢猫。", "喜欢"), { before: "我", after: "猫。" });
});

test("blank rechaza la palabra ausente o repetida (se delataría)", () => {
  assert.equal(blank("我爱猫。", "喜欢"), null);
  assert.equal(blank("我看看书。", "看"), null);
  assert.equal(blank("我看书。", ""), null);
});

test("pickSentence prefiere la maestra y salta las que no sirven", () => {
  const c = card("a", "猫", "我爱狗。", "我有一只猫。", "*猫很可爱。");
  assert.equal(pickSentence(c)?.zh, "猫很可爱。");
  assert.equal(pickSentence(card("b", "猫", "我爱狗。", "猫猫猫。")), null);
});

const pool = [card("a", "猫", "我有一只猫。"), card("b", "狗", "他有一只狗。"), card("c", "喜欢", "我喜欢你。"), card("d", "学习", "我爱学习。"), card("e", "学", "我去学校。")];

test("cada pregunta lleva la respuesta y distractores distintos", () => {
  for (const q of buildQuestions(pool, seededRng(1))) {
    assert.ok(q.options.some((o) => o.id === q.card.id));
    assert.equal(new Set(q.options.map((o) => o.hanzi)).size, q.options.length);
    assert.ok(q.options.length >= 2 && q.options.length <= 3);
    assert.equal(q.before + q.card.hanzi + q.after, q.sentence.zh);
  }
});

test("un distractor no contiene la respuesta ni está contenido en ella", () => {
  for (let seed = 0; seed < 60; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "d");
    assert.ok(q && !q.options.some((o) => o.id === "e"));
  }
});

test("se prefieren distractores de la misma longitud", () => {
  for (let seed = 0; seed < 60; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "a");
    assert.ok(q);
    const others = q.options.filter((o) => o.id !== "a");
    assert.ok(others.some((o) => o.hanzi.length === 1));
  }
});

test("sin frase con hueco la palabra se omite (pero sirve de distractor); sin distractores también", () => {
  assert.deepEqual(buildQuestions([card("a", "猫", "我爱狗。"), card("b", "狗", "他有一只狗。")], seededRng(1)).map((q) => q.card.id), ["b"]);
  assert.deepEqual(buildQuestions([card("a", "猫", "我有一只猫。")], seededRng(1)), []);
});
