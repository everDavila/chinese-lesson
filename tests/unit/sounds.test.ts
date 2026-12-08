import assert from "node:assert/strict";
import { test } from "node:test";
import { seededRng } from "../../src/lib/pairing.ts";
import { buildQuestions, similarity, type SoundCard } from "../../src/lib/sounds.ts";

const c = (hanzi: string, pinyin: string): SoundCard => ({ id: hanzi, hanzi, pinyin, meaning: "x" });
const pool = [c("百", "bǎi"), c("白", "bái"), c("摆", "bǎi"), c("吧", "ba"), c("爸", "bà"), c("八", "bā"), c("天", "tiān"), c("白天", "báitiān")];

test("las direcciones se alternan empezando por pinyin a hanzi", () => {
  const dirs = buildQuestions(pool, seededRng(1)).map((q) => q.direction);
  assert.equal(dirs[0], "pinyin-hanzi");
  assert.equal(dirs[1], "hanzi-pinyin");
  assert.equal(dirs[2], "pinyin-hanzi");
});

test("cada pregunta lleva la respuesta, entre tres y cuatro opciones y ninguna repetida", () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const q of buildQuestions(pool, seededRng(seed))) {
      assert.ok(q.options.some((o) => o.id === q.card.id));
      assert.ok(q.options.length >= 3 && q.options.length <= 4);
      assert.equal(new Set(q.options.map((o) => o.pinyin)).size, q.options.length, `pinyin repetido en ${q.card.hanzi}`);
      if (q.direction === "pinyin-hanzi") assert.equal(new Set(q.options.map((o) => o.hanzi)).size, q.options.length);
    }
  }
});

test("de pinyin a hanzi, ningún distractor tiene el mismo pinyin que la respuesta (百 y 摆 son bǎi)", () => {
  for (let seed = 0; seed < 80; seed++) {
    for (const q of buildQuestions(pool, seededRng(seed))) {
      if (q.direction !== "pinyin-hanzi") continue;
      for (const o of q.options) if (o.id !== q.card.id) assert.notEqual(o.pinyin, q.card.pinyin);
    }
  }
});

test("las opciones más parecidas son las del mismo sonido con otro tono (bǎi → bái, bà…)", () => {
  assert.ok(similarity(c("百", "bǎi"), c("白", "bái")) > similarity(c("百", "bǎi"), c("天", "tiān")));
  const q = buildQuestions(pool, seededRng(3)).find((x) => x.card.hanzi === "百" && x.direction === "pinyin-hanzi");
  assert.ok(q);
  assert.ok(q.options.some((o) => o.hanzi === "白"));
});

test("de hanzi a pinyin se completa con la misma sílaba en otros tonos aunque la práctica tenga pocas palabras", () => {
  const q = buildQuestions([c("百", "bǎi"), c("天", "tiān"), c("吃", "chī")], seededRng(1)).find((x) => x.direction === "hanzi-pinyin");
  assert.ok(q);
  assert.equal(q.card.hanzi, "天");
  assert.ok(q.options.length >= 3);
  assert.ok(q.options.some((o) => o.id.startsWith("tono:")));
  assert.ok(q.options.some((o) => o.pinyin === "tiān"));
});

test("sin pinyin o con una sola palabra no hay preguntas", () => {
  assert.deepEqual(buildQuestions([c("百", "")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("百", "bǎi")], seededRng(1)), []);
});

test("la misma semilla da las mismas preguntas", () => {
  assert.deepEqual(buildQuestions(pool, seededRng(7)), buildQuestions(pool, seededRng(7)));
});
