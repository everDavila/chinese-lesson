import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, isCorrect, scramble, segment } from "../../src/lib/order.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const lex = new Set(["我们", "喜欢", "学生", "电影", "电影院", "每个"]);

test("parte por la palabra más larga del catálogo y reparte el pinyin", () => {
  const seg = segment("我们喜欢电影院。", "Wǒmen xǐhuan diànyǐngyuàn.", lex)!;
  assert.deepEqual(seg.tiles.map((t) => t.zh), ["我们", "喜欢", "电影院"]);
  assert.deepEqual(seg.tiles.map((t) => t.pinyin), ["wǒmen", "xǐhuan", "diànyǐngyuàn"]);
  assert.equal(seg.tail, "。");
});

test("lo que no está en el catálogo queda en piezas de un carácter", () => {
  const seg = segment("我是老师。", "Wǒ shì lǎo shī.", new Set())!;
  assert.deepEqual(seg.tiles.map((t) => t.zh), ["我", "是", "老", "师"]);
});

test("una pieza larga se parte donde el pinyin pone un espacio", () => {
  const seg = segment("每个学生都来。", "Měi gè xuésheng dōu lái.", new Set([...lex, "每个学生"]))!;
  assert.deepEqual(seg.tiles.map((t) => t.zh), ["每", "个", "学生", "都", "来"]);
});

test("caracteres sueltos que el pinyin escribe juntos se unen", () => {
  const seg = segment("我吃西蓝花。", "Wǒ chī xīlánhuā.", new Set())!;
  assert.deepEqual(seg.tiles.map((t) => t.zh), ["我", "吃", "西蓝花"]);
});

test("sin encaje entre pinyin y chino no hay segmentación", () => {
  assert.equal(segment("这里很好玩儿。", "Zhèlǐ hěn hǎowánr.", lex), null);
  assert.equal(segment("我10分钟后回来。", "Wǒ shí fēnzhōng hòu huílai.", lex), null);
});

test("una pregunta por palabra, de 3 a 8 piezas y sin piezas repetidas", () => {
  const card = (id: string, hanzi: string, sentences: { zh: string; pinyin: string; es: string; master?: boolean }[]) => ({ id, hanzi, pinyin: "x", meaning: "m", sentences });
  const qs = buildQuestions(
    [
      card("a", "喜欢", [{ zh: "他是。", pinyin: "Tā shì.", es: "corta" }, { zh: "我们喜欢电影。", pinyin: "Wǒmen xǐhuan diànyǐng.", es: "buena" }]),
      card("b", "是", [{ zh: "他踢球踢得好。", pinyin: "Tā tī qiú tī de hǎo.", es: "repite 踢" }]),
      card("c", "好", [{ zh: "我们喜欢学生。", pinyin: "Wǒmen xǐhuan xuésheng.", es: "normal" }, { zh: "我们喜欢电影。", pinyin: "Wǒmen xǐhuan diànyǐng.", es: "maestra", master: true }]),
    ],
    lex,
  );
  assert.deepEqual(qs.map((q) => [q.id, q.es]), [["a", "buena"], ["c", "maestra"]]);
});

test("al barajar nunca queda en el orden correcto, y el orden correcto se reconoce", () => {
  const tiles = ["我", "喜欢", "电影"].map((zh, id) => ({ id, zh, pinyin: "" }));
  for (let seed = 1; seed < 30; seed++) assert.ok(!isCorrect(scramble(tiles, seededRng(seed)), tiles));
  assert.ok(isCorrect([...tiles], tiles));
  assert.ok(!isCorrect([tiles[1], tiles[0], tiles[2]], tiles));
});
