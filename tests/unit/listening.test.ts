import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, type ListenCard } from "../../src/lib/listening.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const c = (id: string, hanzi: string, pinyin: string): ListenCard => ({ id, hanzi, pinyin, meaning: id });
const pool = [c("a", "好", "hǎo"), c("b", "高", "gāo"), c("d", "疼", "téng"), c("e", "号", "hào"), c("f", "猫", "māo")];

test("cada pregunta lleva la respuesta y distractores distintos", () => {
  for (const q of buildQuestions(pool, seededRng(1))) {
    assert.equal(q.options.length, 3);
    assert.ok(q.options.some((o) => o.id === q.card.id));
    assert.equal(new Set(q.options.map((o) => o.hanzi)).size, 3);
  }
});

test("un distractor no suena igual que la respuesta (hǎo y hào)", () => {
  for (let seed = 0; seed < 100; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "a");
    assert.ok(q && !q.options.some((o) => o.id === "e"));
  }
});

test("sin distractores posibles la palabra se omite", () => {
  assert.deepEqual(buildQuestions([c("a", "好", "hǎo"), c("e", "号", "hào")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("a", "好", "hǎo")], seededRng(1)), []);
});

test("con pocas palabras hay menos opciones, no menos de dos", () => {
  const qs = buildQuestions([c("a", "好", "hǎo"), c("b", "高", "gāo")], seededRng(1));
  assert.equal(qs.length, 2);
  assert.ok(qs.every((q) => q.options.length === 2));
});

test("hanzi repetidos cuentan una vez", () => {
  const qs = buildQuestions([c("a", "好", "hǎo"), c("a2", "好", "hǎo"), c("b", "高", "gāo")], seededRng(1));
  assert.equal(qs.length, 2);
});
