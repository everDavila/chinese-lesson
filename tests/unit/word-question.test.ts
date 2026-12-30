import assert from "node:assert/strict";
import { test } from "node:test";
import { costUsd } from "../../src/lib/grammar-ai.ts";
import { ANSWER_CALL, explainMessages, parseAnswer, questionKey, questionMessages, questionProblem, QUESTION_MAX, splitHanzi, suggestionsFor, type AskedWord } from "../../src/lib/word-question.ts";

const word: AskedWord = { order: 108, hanzi: "了", pinyin: "le", meaning: "partícula", level: 1, sentences: [{ zh: "我吃了。", pinyin: "wǒ chī le", es: "Comí." }] };

test("la llamada razona y, en el peor caso, cabe en lo que reserva la migración 20261228030000", () => {
  assert.equal(ANSWER_CALL.thinking, true);
  assert.ok(costUsd(900, ANSWER_CALL.maxTokens) <= 0.00476);
});

test("solo salen preguntas con texto, cortas y sin datos personales", () => {
  assert.equal(questionProblem("¿Puedo decir 朋友们?"), null);
  assert.equal(questionProblem("了"), null);
  assert.equal(questionProblem("  ¿? "), "empty");
  assert.equal(questionProblem("a".repeat(QUESTION_MAX + 1)), "long");
  for (const q of ["soy ana@correo.com", "mira https://x.com", "www.x.com", "llámame al 999 888 777"]) assert.equal(questionProblem(q), "personal", q);
  assert.equal(questionProblem("¿Puedo decir 2026年12月?"), null);
  for (const h of ["我", "你"]) for (const s of suggestionsFor(h)) assert.equal(questionProblem(s), null);
});

test("la misma pregunta escrita distinto comparte respuesta; las distintas no", () => {
  const k = questionKey("¿Puedo decir 朋友们?");
  for (const q of ["puedo decir 朋友们", "  Puedo  decir 朋友们？ ", "¿PUEDO decir 朋友们?!"]) assert.equal(questionKey(q), k, q);
  assert.notEqual(questionKey("¿Puedo decir 朋友?"), k);
});

test("a la IA van la palabra y la pregunta, nada más", () => {
  const sent = JSON.parse(questionMessages(word, " ¿es  el pasado? ")[1].content);
  assert.deepEqual(Object.keys(sent), ["palabra", "pinyin", "significado", "nivelHSK", "frasesDeLaFicha", "pregunta"]);
  assert.equal(sent.pregunta, "¿es el pasado?");
});

test("lee una respuesta buena y tira los ejemplos raros", () => {
  const r = parseAnswer(JSON.stringify({ tema: true, respuesta: "**No.** Marca", ejemplos: [{ zh: "我吃了。", es: "Comí." }, { zh: "wǒ chī le", es: "x" }, { zh: "他来了。" }, { zh: "他来了。", es: "Llegó." }, { zh: "好了。", es: "Listo." }], seguro: true }));
  assert.deepEqual(r, { kind: "answer", answer: { text: "No. Marca", examples: [{ zh: "我吃了。", es: "Comí." }, { zh: "他来了。", es: "Llegó." }], sure: true } });
});

test("sin decir si está segura, se avisa; fuera de tema no muestra lo que escribió", () => {
  const r = parseAnswer('{"tema":true,"respuesta":"Sí."}');
  assert.ok(r?.kind === "answer" && !r.answer.sure);
  assert.deepEqual(parseAnswer('{"tema":false,"respuesta":"Argentina"}'), { kind: "off-topic" });
});

test("lo que no tiene la forma esperada no se muestra", () => {
  for (const c of ["", "hola", "null", "[]", '{"respuesta":"Sí."}', '{"tema":true,"respuesta":" "}', '{"tema":"sí","respuesta":"x"}']) assert.equal(parseAnswer(c), null, c);
});

test("separa los hanzi del español", () => {
  assert.deepEqual(splitHanzi("Di 朋友们好！ y ya"), [{ text: "Di ", zh: false }, { text: "朋友们好！", zh: true }, { text: " y ya", zh: false }]);
  assert.equal(splitHanzi("a，b 你").map((p) => p.text).join(""), "a，b 你");
});

test("«Explicar» manda solo la ficha, y dos veces lo mismo comparte respuesta", () => {
  const sent = JSON.parse(explainMessages(word)[1].content);
  assert.deepEqual(Object.keys(sent), ["palabra", "pinyin", "significado", "nivelHSK", "frasesDeLaFicha"]);
  assert.deepEqual(sent.frasesDeLaFicha, [{ zh: "我吃了。", es: "Comí." }]);
  assert.deepEqual(explainMessages(word), explainMessages({ ...word }));
  assert.notDeepEqual(explainMessages(word), explainMessages({ ...word, meaning: "otra" }));
});
