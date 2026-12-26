import assert from "node:assert/strict";
import { test } from "node:test";
import { cardsForWordsHref, nextBlock, parseWordIds, pickForPractice, pickSeen, progressOf, type PickState } from "../../src/lib/practice-pick.ts";

const now = new Date("2026-12-26T12:00:00Z");
const past = "2026-12-26T11:00:00.000Z";
const tomorrow = "2026-12-27T12:00:00.000Z";
const ids = Array.from({ length: 50 }, (_, i) => `w${i}`);
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const states = (entries: [string, string, string | null][]) => new Map<string, PickState>(entries.map(([id, stage, dueAt]) => [id, { stage, dueAt }]));

test("tras acertar 20, la siguiente tanda trae las 20 que siguen, no las mismas", () => {
  const first = pickForPractice(ids, new Map(), 20, now);
  const after = states(first.map((id) => [id, "seen", tomorrow]));
  assert.deepEqual(pickForPractice(ids, after, 20, now), ids.slice(20, 40));
});

test("avance de una fuente: vistas incluye dominadas, y lo descartado no cuenta", () => {
  const s = states([["w0", "mastered", tomorrow], ["w1", "seen", past], ["w2", "fragile", tomorrow], ["w3", "dismissed", null]]);
  assert.deepEqual(progressOf([...ids, "w0"], s, now), { total: 49, seen: 3, mastered: 1, due: 1 });
});

test("«Sigue aquí»: salta el bloque al día y se queda en el que tiene repaso o palabras sin ver", () => {
  const blocks = [{ value: "a" }, { value: "b" }];
  const done = { total: 50, seen: 50, mastered: 3, due: 0 };
  assert.equal(nextBlock(blocks, { a: done, b: { total: 50, seen: 0, mastered: 0, due: 0 } })?.value, "b");
  assert.equal(nextBlock(blocks, { a: { ...done, due: 1 }, b: done })?.value, "a");
  assert.equal(nextBlock(blocks, { a: done, b: done }), undefined);
});

test("llevar a tarjetas: solo lo visto sin dominar, lo más urgente primero", () => {
  const s = states([["w0", "mastered", past], ["w1", "seen", tomorrow], ["w2", "fragile", past], ["w3", "dismissed", null]]);
  assert.deepEqual(pickSeen(ids, s, 10), ["w2", "w1"]);
});

test("enlace a las tarjetas de lo practicado: ids reales, sin repetir y con tope", () => {
  assert.equal(cardsForWordsHref(["n0", "n1"]), null);
  assert.equal(cardsForWordsHref([uuid(1), uuid(1), "n2"]), `/estudiante?repaso=estas&palabras=${uuid(1)}&ejercicio=tarjeta`);
  assert.equal(parseWordIds(Array.from({ length: 80 }, (_, i) => uuid(i)).join(",")).length, 60);
  assert.deepEqual(parseWordIds("x,') or 1=1"), []);
});
