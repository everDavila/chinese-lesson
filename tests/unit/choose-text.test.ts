import assert from "node:assert/strict";
import test from "node:test";
import { missHelp, splitMeaning } from "../../src/lib/choose-text.ts";

test("splitMeaning: la primera acepción manda y lo demás acompaña", () => {
  assert.deepEqual(splitMeaning("té"), { main: "té", rest: "" });
  assert.deepEqual(splitMeaning("pensar en; querer; creer"), { main: "pensar en", rest: "querer; creer" });
  assert.deepEqual(splitMeaning("disculpa (por algo leve); sentir vergüenza"), { main: "disculpa", rest: "(por algo leve); sentir vergüenza" });
  assert.deepEqual(splitMeaning(""), { main: "", rest: "" });
});

const know = { hanzi: "认识", meaning: "conocer; reconocer" };
const NUANCE = "Se usa con personas. Saber un dato es 知道; conocer más a fondo, 了解.";

test("missHelp: usa la frase del matiz que nombra a la otra palabra", () => {
  assert.equal(missHelp(know, { hanzi: "知道", meaning: "saber" }, NUANCE), "Saber un dato es 知道.");
  assert.equal(missHelp(know, { hanzi: "了解", meaning: "comprender" }, NUANCE), "Conocer más a fondo, 了解.");
});

test("missHelp: también vale el matiz de la que se eligió, y se dice de quién habla", () => {
  assert.equal(missHelp({ hanzi: "很", meaning: "muy" }, { hanzi: "极", meaning: "sumamente" }, undefined, "Es más enfático que 很."), "极: es más enfático que 很.");
});

test("missHelp: una palabra dentro de otra no cuenta como nombrada", () => {
  const no = { hanzi: "不", meaning: "no" };
  assert.equal(missHelp(no, { hanzi: "是", meaning: "ser" }, "Se pronuncia bú delante de otra cuarta tonal: 不是 bú shì."), "不 es «no».");
});

test("missHelp: sin matiz, lo que comparten; si nada, qué era; una frase larga no entra", () => {
  assert.equal(missHelp({ hanzi: "不好意思", meaning: "disculpa" }, { hanzi: "没意思", meaning: "aburrido" }), "Se parecen: las dos llevan 意思.");
  assert.equal(missHelp({ hanzi: "茶", meaning: "té; infusión" }, { hanzi: "书", meaning: "libro" }), "茶 es «té».");
  assert.equal(missHelp({ hanzi: "茶", meaning: "té" }, { hanzi: "书", meaning: "libro" }, `${"larguísimo ".repeat(8)}书.`), "茶 es «té».");
});

test("missHelp: un significado larguísimo se acorta por palabra entera", () => {
  assert.equal(missHelp({ hanzi: "了", meaning: "partícula que indica cambio o acción completada" }, { hanzi: "书", meaning: "libro" }), "了 es «partícula que indica cambio o…».");
});
