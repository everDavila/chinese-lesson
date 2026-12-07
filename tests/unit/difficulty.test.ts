import assert from "node:assert/strict";
import { test } from "node:test";
import { difficultyOf } from "../../src/lib/practice-pick.ts";

test("por nivel HSK medio: básico, intermedio, avanzado", () => {
  assert.equal(difficultyOf(1), "basic");
  assert.equal(difficultyOf(2.5), "basic");
  assert.equal(difficultyOf(2.51), "intermediate");
  assert.equal(difficultyOf(4.5), "intermediate");
  assert.equal(difficultyOf(4.56), "advanced");
  assert.equal(difficultyOf(9), "advanced");
});

test("sin nivel no hay dificultad", () => {
  assert.equal(difficultyOf(null), null);
  assert.equal(difficultyOf(undefined), null);
  assert.equal(difficultyOf(Number.NaN), null);
});
