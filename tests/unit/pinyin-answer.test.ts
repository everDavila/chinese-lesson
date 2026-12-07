import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, judgePinyin, normalizeTyped } from "../../src/lib/pinyin-answer.ts";

test("los números de tono se vuelven marcas", () => {
  assert.equal(normalizeTyped("ni3hao3"), "nǐhǎo");
  assert.equal(normalizeTyped("  Ni3 Hao3 "), "nǐ hǎo");
  assert.equal(normalizeTyped("lv4"), "lǜ");
  assert.equal(normalizeTyped("ren4shi5"), "rènshi");
});

test("con marcas, con números o con espacios distintos es lo mismo", () => {
  assert.equal(judgePinyin("nǐhǎo", "nǐhǎo"), "right");
  assert.equal(judgePinyin("ni3 hao3", "nǐhǎo"), "right");
  assert.equal(judgePinyin("xi1an1", "Xī'ān"), "right");
  assert.equal(judgePinyin("nǚ", "nǚ"), "right");
  assert.equal(judgePinyin("nv3", "nǚ"), "right");
});

test("el tono neutro se escribe sin marca o con 5", () => {
  assert.equal(judgePinyin("ren4shi", "rènshi"), "right");
  assert.equal(judgePinyin("ren4shi5", "rènshi"), "right");
});

test("letras bien con el tono mal o sin tono es «tones»", () => {
  assert.equal(judgePinyin("nihao", "nǐhǎo"), "tones");
  assert.equal(judgePinyin("ni2hao3", "nǐhǎo"), "tones");
});

test("otras letras o vacío es «wrong»", () => {
  assert.equal(judgePinyin("ni3hau3", "nǐhǎo"), "wrong");
  assert.equal(judgePinyin("   ", "nǐhǎo"), "wrong");
});

test("las preguntas omiten repetidos y palabras sin pinyin", () => {
  const c = (id: string, hanzi: string, pinyin: string) => ({ id, hanzi, pinyin, meaning: "x" });
  assert.deepEqual(buildQuestions([c("a", "你", "nǐ"), c("b", "你", "nǐ"), c("c", "好", "")]).map((q) => q.id), ["a"]);
});
