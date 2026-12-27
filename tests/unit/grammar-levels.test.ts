import { test } from "node:test";
import assert from "node:assert/strict";
import { seededRng } from "../../src/lib/pairing.ts";
import { buildSession, checkOrdena, eligeOptions, pinyinOf, pointsOf, questionsOf, sentenceOf, type EligeItem } from "../../src/lib/grammar-levels.ts";

test("HSK 1: 12 puntos y ejercicios de los tres tipos, sin Traza", () => {
  assert.equal(pointsOf(1).length, 12);
  const qs = questionsOf(1);
  assert.ok(qs.length >= 100);
  assert.deepEqual(new Set(qs.map((q) => q.item.type)), new Set(["ordena", "elige", "al-reves"]));
  assert.equal(questionsOf(2).length, 0);
  assert.ok(questionsOf(1, { point: "mei" }).every((q) => q.point.id === "mei"));
  // Todo está en borrador: para el alumno, nada todavía.
  assert.equal(questionsOf(1, { reviewedOnly: true }).length, 0);
});

test("buildSession: tamaño pedido y sin el mismo punto dos veces seguidas", () => {
  for (let seed = 1; seed < 20; seed++) {
    const s = buildSession(questionsOf(1), 10, seededRng(seed));
    assert.equal(s.length, 10);
    for (let i = 1; i < s.length; i++) assert.notEqual(s[i].point.id, s[i - 1].point.id);
  }
  const one = buildSession(questionsOf(1, { point: "dou" }), 99, seededRng(3));
  assert.equal(one.length, questionsOf(1, { point: "dou" }).length);
});

test("checkOrdena acepta cualquier orden válido y elige el más parecido para «Era así»", () => {
  const answers = [["我", "昨天", "没", "去"], ["昨天", "我", "没", "去"]];
  assert.equal(checkOrdena(["昨天", "我", "没", "去"], answers).ok, true);
  const bad = checkOrdena(["昨天", "我", "去", "没"], answers);
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.answer, ["昨天", "我", "没", "去"]);
  assert.deepEqual(bad.fits, [true, true, false, false]);
});

test("eligeOptions: la buena y la mala, una sola correcta", () => {
  const item = questionsOf(1).find((q) => q.item.type === "elige")!.item as EligeItem;
  const opts = eligeOptions(item, seededRng(5));
  assert.equal(opts.length, 2);
  assert.equal(opts.filter((o) => o.ok).length, 1);
  assert.equal(opts.find((o) => o.ok)!.piece, item.pieces[item.gap]);
});

test("frase y pinyin: signo final y coma pegada", () => {
  const item = { pieces: ["对不起", "，", "请", "坐"], end: "。" } as unknown as EligeItem;
  assert.equal(sentenceOf(item), "对不起，请坐。");
  assert.equal(pinyinOf(["duìbuqǐ", ",", "qǐng", "zuò"]), "duìbuqǐ, qǐng zuò");
});
