import assert from "node:assert/strict";
import test from "node:test";
import { findStruggles, type PastAnswer } from "../../src/lib/answer-memory.ts";
import { tasksFromBatches, tasksFromSentences, wordsTogether, type LevelWord } from "../../src/lib/correction-tasks.ts";
import { CORRECTION_CALLS, CORRECTION_WORST, cleanIntent, correctionMessages, diffSentences, hideAnswer, parseCorrection, sentenceProblem } from "../../src/lib/free-correction.ts";
import { costUsd } from "../../src/lib/grammar-ai.ts";
import { sentencePinyin } from "../../src/lib/sentence-pinyin.ts";

const words = [{ hanzi: "读" }, { hanzi: "大学" }];

test("solo sale una frase en hanzi, corta y con las dos palabras", () => {
  assert.equal(sentenceProblem("我读大学。", words), null);
  assert.deepEqual(sentenceProblem(" 。", words), { kind: "empty" });
  assert.deepEqual(sentenceProblem("我读大学 ever@x.com", words), { kind: "not-hanzi" });
  assert.deepEqual(sentenceProblem("我读大学99", words), { kind: "not-hanzi" });
  assert.deepEqual(sentenceProblem("我读书。", words), { kind: "missing", word: "大学" });
  assert.deepEqual(sentenceProblem("我读大学" + "好".repeat(40), words), { kind: "long" });
});

test("lo que quiso decir no lleva correos, enlaces ni teléfonos", () => {
  assert.equal(cleanIntent("  Estudio en la   universidad "), "Estudio en la universidad");
  for (const bad of ["escríbeme a a@b.com", "https://x.pe", "llama al 987 654 321", "a".repeat(121)]) assert.equal(cleanIntent(bad), null);
});

test("a la IA van la frase, las palabras y la intención, nada más", () => {
  assert.deepEqual(JSON.parse(correctionMessages("我读大学", words, "")[1].content), { frase: "我读大学", palabrasPedidas: ["读", "大学"] });
});

const reply = (o: object) => JSON.stringify({ correcta: false, corregida: "我明天去商店。", errores: [{ tipo: "orden", porque: "El tiempo va antes." }], punto: "orden-tiempo", ...o });

test("lee la corrección: motivo, tipo y punto de la lista", () => {
  assert.deepEqual(parseCorrection(reply({}), "我去商店明天"), { correct: false, corrected: "我明天去商店。", reasons: [{ kind: "order", text: "El tiempo va antes." }], point: "orden-tiempo" });
  assert.equal(parseCorrection(reply({ punto: "inventado" }), "我去商店明天")?.point, null);
  assert.equal(parseCorrection(reply({ punto: "toString" }), "我去商店明天")?.point, null);
  assert.equal(parseCorrection(reply({ errores: [{ tipo: "raro", porque: "x" }] }), "我去商店明天")?.reasons[0].kind, "incorrect");
});

test("una respuesta que se contradice no es un veredicto", () => {
  assert.equal(parseCorrection("no es json", "我"), null);
  assert.equal(parseCorrection(reply({ correcta: "sí" }), "我去商店明天"), null);
  assert.equal(parseCorrection(reply({}), "我明天去商店"), null, "dice que está mal y devuelve la misma");
  assert.equal(parseCorrection(reply({ errores: [] }), "我去商店明天"), null, "corrige sin decir por qué");
  assert.equal(parseCorrection(reply({ corregida: "I go" }), "我去商店明天"), null);
});

test("si estaba bien, la frase es la del alumno aunque la IA la retoque", () => {
  assert.deepEqual(parseCorrection(reply({ correcta: true, corregida: "otra" }), " 我明天去商店 "), { correct: true, corrected: "我明天去商店", reasons: [], point: "orden-tiempo" });
});

test("al reescribir, el motivo no trae la respuesta", () => {
  assert.equal(hideAnswer("El lugar va antes: 我在家吃饭。 No 我吃饭在家.", "我在家吃饭。"), "El lugar va antes: … No 我吃饭在家.");
  assert.equal(hideAnswer("Va así: 贵了，买不了", "贵了买不了"), "Va así: …");
});

test("marca solo lo que cambia, sin contar la puntuación", () => {
  const d = diffSentences("我去商店明天", "我明天去商店。");
  assert.equal(d.from.map((p) => p.text).join(""), "我去商店明天");
  assert.equal(d.to.map((p) => p.text).join(""), "我明天去商店。");
  assert.deepEqual(d.from.filter((p) => p.changed).map((p) => p.text), ["明天"]);
  assert.deepEqual(d.to.filter((p) => p.changed).map((p) => p.text), ["明天"]);
});

test("no parte una palabra por la mitad al marcarla", () => {
  const { from, to } = diffSentences("我学习汉语在大学。", "我在大学学习汉语。");
  assert.deepEqual(from.filter((p) => p.changed).map((p) => p.text), ["在大学"]);
  assert.deepEqual(to.filter((p) => p.changed).map((p) => p.text), ["在大学"]);
  assert.equal(to.map((p) => p.text).join(""), "我在大学学习汉语。");
  assert.deepEqual(diffSentences("我有三书", "我有三本书").to.filter((p) => p.changed).map((p) => p.text), ["本"]);
  assert.deepEqual(diffSentences("好好", "好好好").to.filter((p) => p.changed).map((p) => p.text), ["好"]);
});

test("un nombre fuera del temario también se lee", () => {
  const readings = { words: new Map([["我", "wǒ"], ["叫", "jiào"], ["是", "shì"], ["人", "rén"]]), chars: new Map([["安", "ān"]]) };
  assert.equal(sentencePinyin("我叫安娜。", readings), "Wǒ jiào ān nà.");
  assert.equal(sentencePinyin("我是秘鲁人。", readings), "Wǒ shì Bìlǔ rén.");
});

test("pinyin por palabra más larga, con los cambios de 不 y 一", () => {
  const readings = { words: new Map(Object.entries({ 我: "wǒ", 不: "bù", 是: "shì", 吃: "chī", 大学: "dàxué", 一: "yī", 个: "gè", 人: "rén", 起: "qǐ", 十: "shí", 天: "tiān" })), chars: new Map([["大", "dà"], ["杯", "bēi"]]) };
  const p = (s: string) => sentencePinyin(s, readings);
  assert.equal(p("我不是大学。"), "Wǒ bú shì dàxué.");
  assert.equal(p("我不吃，不。"), "Wǒ bù chī, bù.");
  assert.equal(p("一个人"), "Yí ge rén");
  assert.equal(p("一杯"), "Yì bēi");
  assert.equal(p("十一天"), "Shí yī tiān");
});

const W = (hanzi: string, pos: string): [string, LevelWord] => [hanzi, { hanzi, pinyin: "x", meaning: "x", pos }];
const level = new Map([W("读", "动"), W("大学", "名"), W("学生", "名"), W("学", "动"), W("喝", "动"), W("茶", "名"), W("我", "代")]);
const rng = () => 0.3;
const never = () => false;

test("las dos palabras salen de la misma tanda, de clases distintas y sin repetirse", () => {
  const batches = [["我", "喝", "茶"], ["读", "大学", "学生", "学"]];
  const tasks = tasksFromBatches(batches, level, new Set(), never, 5, rng);
  assert.ok(tasks.length >= 2);
  const used = tasks.flat().map((w) => w.hanzi);
  assert.equal(new Set(used).size, used.length);
  assert.ok(!used.includes("我"));
  for (const [a, b] of tasks) {
    assert.ok(batches.some((x) => x.includes(a.hanzi) && x.includes(b.hanzi)));
    assert.notEqual(level.get(a.hanzi)?.pos, level.get(b.hanzi)?.pos);
    assert.ok(!a.hanzi.includes(b.hanzi) && !b.hanzi.includes(a.hanzi));
  }
  assert.ok(["读", "学"].includes(tasksFromBatches(batches, level, new Set(["读", "大学"]), never, 1, rng)[0].map((w) => w.hanzi).find((h) => level.get(h)?.pos === "动") ?? ""), "primero, la tanda empezada");
  const together = wordsTogether([{ tiles: ["学生", "读"] }]);
  assert.deepEqual(tasksFromBatches(batches.slice(1), level, new Set(), together, 1, rng)[0].map((w) => w.hanzi).sort(), ["学生", "读"].sort(), "gana la pareja que el temario junta");
});

test("sin tandas, la pareja sale de una frase del temario", () => {
  const entry = { hanzi: "茶", pinyin: "chá", meaning: "té", level: 2, zh: "我喝茶", es: "", tiles: ["我", "喝", "茶"], reading: [] };
  assert.deepEqual(tasksFromSentences([entry, { ...entry, level: 3 }], 2, level, new Set(), 5, rng).map((t) => t.map((w) => w.hanzi)), [["茶", "喝"]]);
});

test("«Lo que te cuesta» suma el punto de Corregir al de Gramática, y sin punto no culpa a la palabra", () => {
  const a = (exercise: "corregir" | "gramatica", item: string | null, day: number): PastAnswer => ({ exercise, senseId: "s", item, hit: false, kind: "incorrect", chosenSense: null, chosen: null, expected: null, at: `2026-12-${day}T15:00:00Z` });
  const [s, ...rest] = findStruggles([a("corregir", "mei", 20), a("gramatica", "mei-1", 21), a("corregir", "mei", 22), a("corregir", null, 20), a("corregir", null, 21), a("corregir", null, 22)]);
  assert.deepEqual([s.point, s.misses, rest.length], ["mei", 3, 0]);
});

test("lo que puede gastar una revisión cabe en la reserva de la migración 20261227050000", () => {
  const [long, short] = CORRECTION_CALLS;
  const { prompt } = CORRECTION_WORST;
  assert.ok(costUsd(prompt, long.maxTokens) <= 0.00502);
  // Un primer intento que falla en menos de 5 s alcanza a escribir unos 900 tokens (170 por segundo, medido).
  assert.ok(costUsd(2 * prompt, 900 + short.maxTokens) <= 0.00502);
});
