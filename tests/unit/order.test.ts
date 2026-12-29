import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, checkOrder, isCorrect, orderWhy, scramble, segment, writeOrder } from "../../src/lib/order.ts";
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

/** Las mismas piezas de `answer`, en otro orden. */
const put = (answer: { id: number; zh: string; pinyin: string }[], ...zh: string[]) => zh.map((z) => answer.find((t) => t.zh === z)!);
const movedOf = (r: ReturnType<typeof checkOrder>) => r.answer.filter((t) => r.moved.has(t.id)).map((t) => t.zh);

test("checkOrder: el orden correcto no tiene diagnóstico", () => {
  const r = checkOrder(put(ans, "我", "白天", "上班"), ans);
  assert.equal(r.moved.size, 0);
  assert.equal(r.diagnosis, null);
});

test("checkOrder: señala solo lo que hay que mover, no lo que quedó corrido", () => {
  const five = T("今天", "我", "有", "三", "课");
  const r = checkOrder(put(five, "我", "有", "三", "课", "今天"), five);
  assert.deepEqual(movedOf(r), ["今天"]);
  assert.deepEqual(r.diagnosis, { kind: "moved", tile: "今天", after: null, before: "我" });
});

test("checkOrder: varias piezas que van juntas se dicen como una", () => {
  const five = T("他们", "在", "球场", "打", "篮球");
  const r = checkOrder(put(five, "他们", "打", "篮球", "在", "球场"), five, [], "在球场 va antes de 打篮球: el «dónde» antes de la acción.");
  assert.deepEqual(movedOf(r), ["在", "球场"]);
  assert.deepEqual(r.diagnosis, { kind: "moved", tile: "在球场", after: "他们", before: "打" });
});

test("checkOrder: con dos vecinas cambiadas se señala la que nombra la nota", () => {
  for (const [note, tile] of [["白天 va antes de 上班.", "白天"], ["上班 va al final.", "上班"]]) assert.deepEqual(movedOf(checkOrder(put(ans, "我", "上班", "白天"), ans, [], note)), [tile]);
});

test("checkOrder: dos piezas lejanas cambiadas entre sí se dicen como intercambio", () => {
  assert.deepEqual(checkOrder(put(ans, "上班", "白天", "我"), ans).diagnosis, { kind: "swap", a: "上班", b: "我" });
});

test("checkOrder: una pieza movida dice entre cuáles va", () => {
  const four = T("我", "每天", "早上", "学习");
  assert.deepEqual(checkOrder(put(ans, "白天", "上班", "我"), ans).diagnosis, { kind: "moved", tile: "我", after: null, before: "白天" });
  assert.deepEqual(checkOrder(put(four, "早上", "我", "每天", "学习"), four).diagnosis, { kind: "moved", tile: "早上", after: "每天", before: "学习" });
  assert.deepEqual(checkOrder(put(four, "我", "学习", "每天", "早上"), four).diagnosis, { kind: "moved", tile: "学习", after: "早上", before: null });
});

test("checkOrder: varios desajustes cuentan las piezas por mover y dan la primera", () => {
  const five = T("我", "每天", "早上", "学习", "汉语");
  assert.deepEqual(checkOrder(put(five, "汉语", "学习", "我", "早上", "每天"), five).diagnosis, { kind: "other", wrong: 3, total: 5, first: "我" });
});

test("orderWhy: la nota sale solo si explica lo que falló", () => {
  const four = T("他", "在", "上海", "工作");
  const note = "在上海 va antes de 工作: primero dónde, luego la acción.";
  const why = (...zh: string[]) => { const p = put(four, ...zh); return orderWhy(note, p, checkOrder(p, four, [], note)); };
  assert.equal(why("他", "工作", "在", "上海"), note);
  assert.equal(why("他", "上海", "在", "工作"), note);
  // 他 fuera de sitio: la nota no habla de eso.
  assert.equal(why("在", "上海", "工作", "他"), null);
  // «我» no cuenta como nombrada porque la nota diga 我们.
  const three = T("我", "很", "好");
  const bad = put(three, "很", "好", "我");
  assert.equal(orderWhy("我们 va primero.", bad, checkOrder(bad, three)), null);
  assert.equal(orderWhy(undefined, bad, checkOrder(bad, three)), null);
});

test("los signos de dentro se ven en la frase original y no en otro orden", () => {
  const [q] = buildQuestions([{ id: "a", hanzi: "大", pinyin: "x", meaning: "m", sentences: [{ zh: "雨大，他走了。", pinyin: "Yǔ dà, tā zǒu le.", es: "e" }] }], new Set());
  assert.equal(writeOrder(q.tiles, q.tail).join(""), "雨大，他走了。");
  assert.equal(writeOrder(put(q.tiles, "他", "走", "了", "雨", "大"), q.tail).join(""), "他走了雨大。");
});

test("desde HSK 2 se prefiere una frase de cuatro piezas o más, sin traer más palabras nuevas", () => {
  const short = { zh: "我们喜欢电影。", pinyin: "Wǒmen xǐhuan diànyǐng.", es: "tres", unseen: 0 };
  const long = { zh: "我们都喜欢电影。", pinyin: "Wǒmen dōu xǐhuan diànyǐng.", es: "cuatro", unseen: 0 };
  const pick = (hsk: number, ...sentences: (typeof short & { master?: boolean })[]) => buildQuestions([{ id: "a", hanzi: "喜欢", pinyin: "x", meaning: "m", hsk, sentences }], lex)[0].es;
  assert.equal(pick(1, short, long), "tres");
  assert.equal(pick(2, short, long), "cuatro");
  assert.equal(pick(3, short, { ...long, unseen: 1 }), "tres");
  assert.equal(pick(2, { ...short, master: true }, long), "tres");
});
