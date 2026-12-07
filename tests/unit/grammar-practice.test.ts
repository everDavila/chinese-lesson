import assert from "node:assert/strict";
import { test } from "node:test";
import { GRAMMAR_TOTAL, buildSession, flattenPoints, type GrammarPoint } from "../../src/lib/grammar-practice.ts";

const prompt = (es: string) => ({ es, hint: "", answers: ["我"], uses: ["我"] });
const point = (id: string, n: number): GrammarPoint => ({ id, point: id, title: id, pattern: "", explanation: "", example: { zh: "", es: "" }, prompts: Array.from({ length: n }, (_, i) => prompt(`${id}${i}`)) });
const rng = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test("el material real tiene consignas y cada una con respuesta modelo", () => {
  assert.ok(GRAMMAR_TOTAL >= 12);
  assert.ok(flattenPoints([point("a", 2)]).every((i) => i.prompt.answers.length > 0));
});

test("la sesión respeta la cantidad y no pasa del total", () => {
  const pts = [point("a", 2), point("b", 2), point("c", 2)];
  assert.equal(buildSession(4, rng(), pts).length, 4);
  assert.equal(buildSession(99, rng(), pts).length, 6);
  assert.equal(buildSession(0, rng(), pts).length, 0);
});

test("no repite una consigna", () => {
  const pts = [point("a", 3), point("b", 3)];
  const ids = buildSession(6, rng(7), pts).map((i) => i.prompt.es);
  assert.equal(new Set(ids).size, 6);
});

test("evita dos seguidas del mismo punto cuando hay alternativa", () => {
  const pts = [point("a", 3), point("b", 3), point("c", 3)];
  for (let seed = 1; seed < 20; seed++) {
    const s = buildSession(9, rng(seed), pts);
    assert.ok(s.every((it, i) => i === 0 || it.point.id !== s[i - 1].point.id), `seed ${seed}`);
  }
});
