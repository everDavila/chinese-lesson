import assert from "node:assert/strict";
import { test } from "node:test";
import { attemptRating, worstStroke, writeVerdict, type WriteAttempt } from "../../src/lib/write-attempt.ts";

const attempt = (misses: Record<number, number>[], extra: Partial<WriteAttempt> = {}): WriteAttempt => ({
  misses, failedStrokes: misses.flatMap((m) => Object.entries(m).flatMap(([s, n]) => Array<number>(n).fill(Number(s)))), shown: false, guided: false, msToFirstAction: 1, msTotal: 2, ...extra,
});

test("la valoración sale de los fallos por carácter", () => {
  assert.equal(attemptRating(attempt([{}])), 4);
  assert.equal(attemptRating(attempt([{ 1: 2 }])), 3);
  assert.equal(attemptRating(attempt([{ 1: 3 }])), 2);
  assert.equal(attemptRating(attempt([{ 1: 3 }, {}])), 3);
  assert.equal(attemptRating(attempt([{ 1: 6 }])), 1);
});

test("calcada sin fallos queda en «Bien»; mostrada, en «No la sé»", () => {
  assert.equal(attemptRating(attempt([{}], { guided: true })), 3);
  assert.equal(attemptRating(attempt([{ 1: 3 }], { guided: true })), 2);
  assert.equal(attemptRating(attempt([{}], { guided: true, shown: true })), 1);
});

test("explica el trazo que más falló, el primero si empatan", () => {
  assert.equal(worstStroke({}), null);
  assert.equal(worstStroke({ 3: 1, 5: 2 }), 5);
  assert.equal(worstStroke({ 3: 2, 5: 2 }), 3);
});

test("el panel dice qué hacer", () => {
  assert.deepEqual(writeVerdict(attempt([{}])), { right: true, title: "¡Bien! Sin fallos" });
  assert.deepEqual(writeVerdict(attempt([{}], { guided: true })), { right: true, title: "¡Bien! La próxima, de memoria" });
  assert.deepEqual(writeVerdict(attempt([{ 0: 1 }, { 2: 1 }])), { right: true, title: "¡Bien! Mira los trazos en rojo" });
  assert.deepEqual(writeVerdict(attempt([{ 0: 4 }])), { right: false, title: "Repasa el trazo en rojo" });
  assert.equal(writeVerdict(attempt([{ 0: 4 }], { shown: true })).right, false);
});
