import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Lesson } from "../../src/lib/lesson-types.ts";
import { fitSentences, sentenceFit } from "../../src/lib/sentence-fit.ts";
import { inStudyOrder, isReordered } from "../../src/lib/study-order.ts";

const json = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), "utf8"));
const level1: { sourceOrder: number; hanzi: string }[] = json("contenido/hsk3-level1.json").words;
const batches: { titulo: string; palabras: string[] }[] = json("contenido/tandas-hsk1.json").tandas;

test("las tandas de HSK 1 tienen las 300 palabras del temario, una vez cada una, de diez en diez", () => {
  const all = batches.flatMap((b) => b.palabras);
  assert.deepEqual([...all].sort(), level1.map((w) => w.hanzi).sort());
  assert.equal(new Set(all).size, all.length);
  assert.ok(batches.every((b) => b.palabras.length === 10));
});

const level2: { sourceOrder: number; hanzi: string }[] = json("contenido/hsk3-level2.json").words;
const batches2: { titulo: string; palabras: { hanzi: string; orden: number }[] }[] = json("contenido/tandas-hsk2.json").tandas;

test("las tandas de HSK 2 tienen las 200 palabras del temario, una vez cada una, de diez en diez", () => {
  const all = batches2.flatMap((b) => b.palabras);
  assert.deepEqual(all.map((p) => p.orden).sort((a, b) => a - b), level2.map((w) => w.sourceOrder));
  const official = new Map(level2.map((w) => [w.sourceOrder, w.hanzi]));
  assert.ok(all.every((p) => official.get(p.orden) === p.hanzi));
  assert.ok(batches2.every((b) => b.palabras.length === 10));
});

test("HSK 2 sale en el orden de las tandas y distingue las dos 花 y las dos 过", () => {
  const sorted = inStudyOrder(level2, (w) => w.sourceOrder);
  assert.deepEqual(sorted.map((w) => w.sourceOrder), batches2.flatMap((b) => b.palabras.map((p) => p.orden)));
  const at = (order: number) => Math.floor(sorted.findIndex((w) => w.sourceOrder === order) / 10) + 1;
  assert.deepEqual([357, 358, 351, 347].map(at), [4, 18, 17, 18]);
});

const level3: { sourceOrder: number; hanzi: string }[] = json("contenido/hsk3-level3.json").words;
const batches3: typeof batches2 = json("contenido/tandas-hsk3.json").tandas;

test("las tandas de HSK 3 tienen las 500 palabras del temario, una vez cada una, y salen en ese orden", () => {
  const all = batches3.flatMap((b) => b.palabras);
  assert.deepEqual(all.map((p) => p.orden).sort((a, b) => a - b), level3.map((w) => w.sourceOrder));
  const official = new Map(level3.map((w) => [w.sourceOrder, w.hanzi]));
  assert.ok(all.every((p) => official.get(p.orden) === p.hanzi));
  assert.ok(batches3.every((b) => b.palabras.length === 10));
  assert.deepEqual(inStudyOrder(level3, (w) => w.sourceOrder).map((w) => w.sourceOrder), all.map((p) => p.orden));
});

test("HSK 1 sale en el orden de las tandas y no pierde palabras; los demás niveles no cambian", () => {
  const sorted = inStudyOrder(level1, (w) => w.sourceOrder);
  assert.deepEqual(sorted.map((w) => w.hanzi), batches.flatMap((b) => b.palabras));
  assert.deepEqual([1, 2, 3, 4, 7].map(isReordered), [true, true, true, false, false]);
});

test("una palabra sin tanda va al final, en su orden oficial", () => {
  assert.deepEqual(inStudyOrder([9002, 9001, 1], (n) => n), [1, 9001, 9002]);
});

const S = (zh: string, pinyin: string, master = false) => ({ zh, pinyin, es: "x", en: "", master });
const batch = new Set(["大学", "读", "学习"]);

test("gana la frase con palabras de la tanda y pierde la que trae desconocidas", () => {
  const linked = sentenceFit(S("他在读大学。", "Tā zài dú dàxué."), "大学", batch, new Set(["他", "在"]));
  const loose = sentenceFit(S("大学很远。", "Dàxué hěn yuǎn."), "大学", batch, new Set(["他", "在"]));
  assert.ok(linked > loose);
});

test("una palabra comodín de la tanda no cuenta como conexión", () => {
  assert.equal(sentenceFit(S("我的大学。", "Wǒ de dàxué."), "大学", new Set(["大学", "我", "的"]), new Set()), 0);
});

test("no confunde una palabra con parte de otra: 本 no está en 日本", () => {
  assert.equal(sentenceFit(S("他去日本。", "Tā qù Rìběn."), "去", new Set(["去", "本"]), new Set(["他"])), -1);
});

test("una compuesta hecha de palabras conocidas cuenta como ellas: 读书 es 读 + 书", () => {
  const pair = new Set(["读", "书"]);
  const linked = sentenceFit(S("我在读书。", "Wǒ zài dúshū."), "书", pair, new Set(["我", "在"]));
  assert.equal(linked, 2);
  assert.ok(linked > sentenceFit(S("我没有书。", "Wǒ méiyǒu shū."), "书", pair, new Set(["我", "没有"])));
});

test("con erhua, que el pinyin no deja cortar, también reconoce las palabras", () => {
  assert.equal(sentenceFit(S("大学在哪儿？", "Dàxué zài nǎr?"), "大学", new Set(["大学", "哪儿"]), new Set(["在"])), 2);
});

const lesson = (sentences: ReturnType<typeof S>[], second: ReturnType<typeof S>[] = []): Lesson => ({
  title: "t",
  componentMeanings: {},
  items: ["大学", "读"].map((hanzi) => ({
    senseId: hanzi, senseIndex: 0, characters: [],
    word: { hanzi, hsk: 1, senses: [{ pinyin: "", category: "", meaning: { es: "", en: "" }, sentences: hanzi === "大学" ? sentences : second }] },
  })),
});
const order = (l: Lesson) => l.items[0].word.senses[0].sentences.map((s) => s.zh);

test("fitSentences pone primero la que encaja, conserva todas y respeta la maestra y los empates", () => {
  const far = S("大学很远。", "Dàxué hěn yuǎn.");
  const near = S("他读大学。", "Tā dú dàxué.");
  assert.deepEqual(order(fitSentences(lesson([far, near]), new Set(["他"]))), [near.zh, far.zh]);
  assert.deepEqual(order(fitSentences(lesson([{ ...far, master: true }, near]), new Set(["他"]))), [far.zh, near.zh]);
  const twin = S("大学很贵。", "Dàxué hěn guì.");
  assert.deepEqual(order(fitSentences(lesson([far, twin]), new Set())), [far.zh, twin.zh]);
});

test("dos palabras de la tanda no abren con la misma frase si hay otra", () => {
  const shared = S("他读大学。", "Tā dú dàxué.");
  const other = S("他在读。", "Tā zài dú.");
  const out = fitSentences(lesson([shared], [shared, other]), new Set(["他", "在"]));
  assert.deepEqual(out.items[1].word.senses[0].sentences.map((s) => s.zh), [other.zh, shared.zh]);
});
