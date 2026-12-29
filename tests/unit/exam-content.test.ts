import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateExam } from "../../scripts/simulacro-validar.mjs";

const load = (name: string) => JSON.parse(readFileSync(`contenido/simulacro/${name}.json`, "utf8"));
type Found = { pieces: string[] };
/** Todas las frases en chino, sin signos. */
const phrases = (o: unknown): string[] => {
  if (Array.isArray(o)) return o.flatMap(phrases);
  if (!o || typeof o !== "object") return [];
  if ("pieces" in o) return [(o as Found).pieces.join("").replace(/[^\p{Script=Han}]/gu, "")];
  return Object.values(o).flatMap(phrases);
};

test("las 35 preguntas del simulacro pasan el validador", () => {
  const { errors, total } = validateExam(load("piloto"));
  assert.deepEqual(errors, []);
  assert.equal(total, 35);
});

test("el piloto no reutiliza oraciones de la muestra, que Ever ya vio", () => {
  const seen = new Set(phrases(load("muestra")).filter((p) => p.length > 5));
  // «¿Qué se puede saber de…?» es la fórmula con que pregunta el examen.
  assert.deepEqual(phrases(load("piloto")).filter((p) => seen.has(p) && !p.startsWith("关于")), []);
});

test("el validador avisa si sobra una respuesta o se sale del nivel", () => {
  const data = load("piloto");
  const banco = data.items.find((i: { id: string }) => i.id === "p-banco-1");
  banco.questions[0].answer = banco.questions[1].answer;
  data.items[1].lines[0].pieces[0] = "钥匙";
  const { errors } = validateExam(data);
  assert.ok(errors.some((e: string) => e.includes("sobrar una")));
  assert.ok(errors.some((e: string) => e.includes("钥匙")));
});
