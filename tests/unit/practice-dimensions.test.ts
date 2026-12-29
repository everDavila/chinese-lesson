import assert from "node:assert/strict";
import test from "node:test";
import { DIMENSIONS, EXERCISES_OUTSIDE_DIMENSIONS, PRACTICE_EXERCISES } from "../../src/lib/practice-dimensions.ts";

test("cada ejercicio de práctica está en una sola dimensión", () => {
  const ids = PRACTICE_EXERCISES.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("solo «estudiar» queda fuera de las dimensiones", () => {
  assert.deepEqual([...EXERCISES_OUTSIDE_DIMENSIONS], ["estudiar"]);
});

test("hay cinco dimensiones y ninguna vacía", () => {
  assert.equal(DIMENSIONS.length, 5);
  assert.ok(DIMENSIONS.every((d) => d.exercises.length > 0));
});
