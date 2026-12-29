import assert from "node:assert/strict";
import { test } from "node:test";
import { seededRng } from "../../src/lib/pairing.ts";
import { buildQuestions, hardestTonePair, markedParts, similarity, tonePair, type SoundCard } from "../../src/lib/sounds.ts";

const c = (hanzi: string, pinyin: string): SoundCard => ({ id: hanzi, hanzi, pinyin, meaning: "x" });
const pool = [c("百", "bǎi"), c("白", "bái"), c("摆", "bǎi"), c("吧", "ba"), c("爸", "bà"), c("八", "bā"), c("天", "tiān"), c("白天", "báitiān")];

test("las dos direcciones van mezcladas, mitad y mitad, y no siempre en el mismo orden", () => {
  const orders = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    const words = [c("一", "yī"), c("二", "èr"), c("三", "sān"), c("四", "sì"), c("五", "wǔ"), c("六", "liù")];
    const dirs = buildQuestions(words, seededRng(seed)).map((q) => q.direction);
    assert.equal(dirs.filter((d) => d === "pinyin-hanzi").length, 3);
    assert.equal(dirs.filter((d) => d === "hanzi-pinyin").length, 3);
    orders.add(dirs.join(","));
  }
  assert.ok(orders.size > 1);
});

test("«solo estas palabras» pregunta solo esas, con distractores de toda la práctica", () => {
  const qs = buildQuestions(pool, seededRng(2), 4, new Set(["百", "八"]));
  assert.deepEqual(qs.map((q) => q.card.hanzi).sort(), ["八", "百"]);
  assert.ok(qs.every((q) => q.options.length >= 3));
});

test("markedParts separa la vocal con tono para pintarla", () => {
  assert.deepEqual(markedParts("mǎi"), [{ text: "m", tone: null }, { text: "ǎ", tone: 3 }, { text: "i", tone: null }]);
  assert.deepEqual(markedParts("ba"), [{ text: "ba", tone: null }]);
  assert.equal(markedParts("báitiān").filter((p) => p.tone).map((p) => p.text).join(""), "áā");
});

test("tonePair: mismo sonido con otro tono da los dos tonos; otro sonido, null", () => {
  assert.deepEqual(tonePair("mǎi", "mài"), [3, 4]);
  assert.deepEqual(tonePair("mài", "mǎi"), [3, 4]);
  assert.equal(tonePair("mǎi", "lái"), null);
  assert.equal(tonePair("mǎi", "mǎi"), null);
});

test("hardestTonePair devuelve el par de tonos que más se cruzó", () => {
  const best = hardestTonePair([{ right: "mǎi", chosen: "mài" }, { right: "shǔ", chosen: "shù" }, { right: "shū", chosen: "shú" }, { right: "tiān", chosen: "chī" }]);
  assert.deepEqual(best, { tones: [3, 4], count: 2 });
  assert.equal(hardestTonePair([{ right: "tiān", chosen: "chī" }]), null);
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
  const q = [...Array(40).keys()].map((seed) => buildQuestions(pool, seededRng(seed)).find((x) => x.card.hanzi === "百" && x.direction === "pinyin-hanzi")).find(Boolean);
  assert.ok(q);
  assert.ok(q.options.some((o) => o.hanzi === "白"));
});

test("de hanzi a pinyin se completa con la misma sílaba en otros tonos aunque la práctica tenga pocas palabras", () => {
  const few = [c("百", "bǎi"), c("天", "tiān"), c("吃", "chī")];
  const q = [...Array(40).keys()].map((seed) => buildQuestions(few, seededRng(seed)).find((x) => x.direction === "hanzi-pinyin" && x.card.hanzi === "天")).find(Boolean);
  assert.ok(q);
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

test("hardestTonePair puede devolver el tono neutro (5): la pantalla final debe nombrarlo", () => {
  assert.deepEqual(hardestTonePair([{ right: "bàba", chosen: "bàbà" }]), { tones: [4, 5], count: 1 });
});
