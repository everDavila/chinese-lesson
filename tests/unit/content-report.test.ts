// npm run test:unit
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { normalizeReport, reasonOptions, REPORT_EXERCISES, REPORT_LIMITS, REPORT_REASONS, REPORT_REASON_LABEL } from "../../src/lib/content-report.ts";

const base = {
  exercise: "elegir",
  itemId: "00000000-0000-0000-0000-00000000bbbb",
  question: "¿Qué significa?  朋友",
  expected: "amigo",
  answer: "familia",
  correct: false,
  reason: "wrong_answer",
  comment: "  Creo que también es «compañero».  ",
};

test("un reporte válido sale limpio: espacios de más fuera, el resto igual", () => {
  assert.deepEqual(normalizeReport(base), { ...base, question: "¿Qué significa? 朋友", comment: "Creo que también es «compañero»." });
});

test("los cuatro motivos tienen su texto, en el orden del diálogo", () => {
  assert.deepEqual(REPORT_REASONS.map((r) => REPORT_REASON_LABEL[r]), [
    "La respuesta correcta está mal",
    "Mi respuesta también vale",
    "La pregunta está mal",
    "Otro problema",
  ]);
});

test("rechaza ejercicio o motivo fuera de la lista", () => {
  assert.equal(normalizeReport({ ...base, exercise: "parejas" }), null);
  assert.equal(normalizeReport({ ...base, reason: "spam" }), null);
});

test("cada ejercicio tiene sus motivos: los comunes, dos en Preguntar y los de trazos en Escribir", () => {
  assert.deepEqual(reasonOptions("frases").map((o) => o.label), REPORT_REASONS.map((r) => REPORT_REASON_LABEL[r]));
  assert.deepEqual(reasonOptions("preguntar").map((o) => o.reason), ["wrong_answer", "other"]);
  assert.deepEqual(reasonOptions("escribir").map((o) => o.reason), [...REPORT_REASONS]);
  assert.equal(reasonOptions("escribir")[1].label, "Lo escribí bien y lo marcó mal");
});

test("la lista de ejercicios es la misma que la última migración que la cambió", () => {
  const dir = "supabase/migrations/";
  const last = readdirSync(dir).sort().map((f) => readFileSync(dir + f, "utf8")).findLast((sql) => sql.includes("add constraint content_reports_exercise_check"));
  const list = last?.match(/exercise in \(([^)]*)\)/)?.[1].match(/\w+/g);
  assert.deepEqual(list, [...REPORT_EXERCISES]);
});

test("rechaza tipos que no son los suyos y entradas que no son objeto", () => {
  assert.equal(normalizeReport(null), null);
  assert.equal(normalizeReport("hola"), null);
  assert.equal(normalizeReport({ ...base, correct: "false" }), null);
  assert.equal(normalizeReport({ ...base, comment: undefined }), null);
  assert.equal(normalizeReport({ ...base, itemId: 7 }), null);
});

test("sin ítem o sin pregunta no hay reporte", () => {
  assert.equal(normalizeReport({ ...base, itemId: "  " }), null);
  assert.equal(normalizeReport({ ...base, question: " \n " }), null);
  assert.equal(normalizeReport({ ...base, itemId: "x".repeat(REPORT_LIMITS.itemId + 1) }), null);
});

test("el comentario de más del máximo se rechaza; los textos mostrados se recortan", () => {
  assert.equal(normalizeReport({ ...base, comment: "a".repeat(REPORT_LIMITS.comment + 1) }), null);
  assert.ok(normalizeReport({ ...base, comment: "a".repeat(REPORT_LIMITS.comment) }));
  const long = normalizeReport({ ...base, question: "q".repeat(1000), expected: "e".repeat(1000), answer: "r".repeat(1000) });
  assert.equal(long?.question.length, REPORT_LIMITS.text);
  assert.equal(long?.expected.length, REPORT_LIMITS.text);
  assert.equal(long?.answer.length, REPORT_LIMITS.text);
});

test("comentario y respuesta vacíos valen (el comentario es opcional)", () => {
  const r = normalizeReport({ ...base, comment: "", answer: "", correct: true });
  assert.equal(r?.comment, "");
  assert.equal(r?.answer, "");
  assert.equal(r?.correct, true);
});

test("no deja pasar campos de más (como user_id)", () => {
  const r = normalizeReport({ ...base, userId: "otro", user_id: "otro" });
  assert.deepEqual(Object.keys(r ?? {}).sort(), ["answer", "comment", "correct", "exercise", "expected", "itemId", "question", "reason"]);
});
