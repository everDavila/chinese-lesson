import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, checkOrder, isCorrect, scramble, segment } from "../../src/lib/order.ts";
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

const T = (...zh: string[]) => zh.map((z, id) => ({ id, zh: z, pinyin: "" }));
const ans = T("我", "白天", "上班");

test("checkOrder: el orden correcto no tiene diagnóstico", () => {
  const r = checkOrder(T("我", "白天", "上班"), ans);
  assert.deepEqual(r.fits, [true, true, true]);
  assert.equal(r.diagnosis, null);
});

test("checkOrder: dos piezas cambiadas entre sí se dicen como intercambio", () => {
  const r = checkOrder(T("我", "上班", "白天"), ans);
  assert.deepEqual(r.fits, [true, false, false]);
  assert.deepEqual(r.diagnosis, { kind: "swap", a: "上班", b: "白天" });
});

test("checkOrder: una pieza movida dice entre cuáles va", () => {
  assert.deepEqual(checkOrder(T("白天", "上班", "我"), ans).diagnosis, { kind: "moved", tile: "我", after: null, before: "白天" });
  assert.deepEqual(checkOrder(T("上班", "我", "白天"), ans).diagnosis, { kind: "moved", tile: "上班", after: "白天", before: null });
  assert.deepEqual(checkOrder(T("上班", "白天", "我"), ans).diagnosis, { kind: "swap", a: "上班", b: "我" });
  const four = T("我", "每天", "早上", "学习");
  assert.deepEqual(checkOrder(T("早上", "我", "每天", "学习"), four).diagnosis, { kind: "moved", tile: "早上", after: "每天", before: "学习" });
  assert.deepEqual(checkOrder(T("每天", "早上", "学习", "我"), four).diagnosis, { kind: "moved", tile: "我", after: null, before: "每天" });
  assert.deepEqual(checkOrder(T("我", "学习", "每天", "早上"), four).diagnosis, { kind: "moved", tile: "学习", after: "早上", before: null });
});

test("checkOrder: varios desajustes cuentan las piezas fuera de sitio y dan la primera", () => {
  const five = T("我", "每天", "早上", "学习", "汉语");
  const r = checkOrder(T("汉语", "学习", "我", "早上", "每天"), five);
  assert.deepEqual(r.diagnosis, { kind: "other", wrong: 5, total: 5, first: "我" });
  assert.deepEqual(checkOrder(T("我", "汉语", "早上", "每天", "学习"), five).diagnosis, { kind: "other", wrong: 3, total: 5, first: null });
});
