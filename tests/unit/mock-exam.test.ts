import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { audioScript, charsOf, clock, listeningOf, parseSaved, readingAnswers, scoreExam, standing, type Exam } from "../../src/lib/mock-exam.ts";

const exam = JSON.parse(readFileSync("contenido/simulacro/piloto.json", "utf8")) as Exam;
const listening = listeningOf(exam);

test("la escucha son 15 preguntas numeradas del 1 al 15, cada una con su respuesta entre sus opciones", () => {
  assert.deepEqual(listening.map((q) => q.n), Array.from({ length: 15 }, (_, i) => i + 1));
  for (const q of listening) assert.ok(q.answer >= 0 && q.answer < q.options.length, `pregunta ${q.n}`);
});

test("lectura del 16 al 30 y caracteres del 31 al 33", () => {
  assert.deepEqual(readingAnswers(exam).map((q) => q.n), Array.from({ length: 15 }, (_, i) => i + 16));
  assert.deepEqual(charsOf(exam).flatMap((it) => it.questions.map((_, i) => it.from + i)), [31, 32, 33]);
});

test("el audio marca cada voz y la pregunta, y la voz del navegador lee sin marcas", () => {
  const { script, spoken } = audioScript(
    [{ voice: "mujer", pieces: ["你", "好"], es: "" }, { voice: "hombre", pieces: ["好"], es: "" }],
    { pieces: ["谁", "？"], es: "" },
  );
  assert.equal(script, "女：你好男：好问：谁？");
  assert.equal(spoken, "你好好谁？");
  // Una línea con «：» dentro cortaría las partes del generador de audio.
  for (const q of listening) for (const l of q.lines) assert.ok(!l.pieces.join("").includes("："), `pregunta ${q.n}`);
  // Los 15 audios son distintos (cada uno es un mp3).
  assert.equal(new Set(listening.map((q) => q.script)).size, 15);
});

test("todo bien da 33 de 33; nada respondido, 0", () => {
  const answers = Object.fromEntries([...listening, ...readingAnswers(exam)].map((q) => [q.n, q.answer]));
  const typed = Object.fromEntries(charsOf(exam).flatMap((it) => it.questions.map((q, i) => [it.from + i, ` ${q.answerText} `])));
  assert.deepEqual(scoreExam(exam, answers, typed).total, { right: 33, count: 33 });
  assert.deepEqual(scoreExam(exam, {}, {}).total, { right: 0, count: 33 });
});

test("lejos, cerca o por encima del 60 %, y el reloj", () => {
  assert.equal(standing({ right: 14, count: 33 }), "far");
  assert.equal(standing({ right: 20, count: 33 }), "near");
  assert.equal(standing({ right: 25, count: 33 }), "above");
  assert.equal(clock(605), "10:05");
});

test("lo guardado se lee solo si tiene la forma esperada", () => {
  assert.equal(parseSaved(null), null);
  assert.equal(parseSaved("{roto"), null);
  assert.equal(parseSaved(JSON.stringify({ v: 1, stage: "otra", answers: {}, typed: {}, heard: 0, deadline: null })), null);
  const ok = parseSaved(JSON.stringify({ v: 1, stage: "reading", answers: { 3: 1, x: 2, 4: "a" }, typed: { 31: "子" }, heard: 4.7, deadline: 123 }));
  assert.deepEqual(ok, { v: 1, stage: "reading", answers: { 3: 1 }, typed: { 31: "子" }, heard: 4, deadline: 123 });
});
