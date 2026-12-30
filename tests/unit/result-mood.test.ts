import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { MOOD_FACE, resultMood } from "../../src/lib/result-mood.ts";

test("la cara sale de cuántas salieron bien", () => {
  const of10 = (n: number) => resultMood(n, 10);
  assert.deepEqual([10, 9, 7, 6, 4, 3, 1, 0].map(of10), ["all", "most", "most", "half", "half", "few", "few", "none"]);
  assert.equal(resultMood(1, 1), "all");
  assert.equal(resultMood(0, 1), "none");
});

test("recuperarlas todas al reforzar no es lo mismo que acertarlas a la primera", () => {
  assert.equal(resultMood(10, 10, true), "recovered");
  assert.equal(resultMood(9, 10, true), "most");
});

test("sin nada comprobado, saluda", () => assert.equal(resultMood(0, 0), "reviewed"));

test("cada cara tiene su dibujo", () => {
  for (const face of Object.values(MOOD_FACE)) for (const size of [256, 512]) assert.ok(existsSync(`public/mascot/xiaomo/${size}/${face}.webp`), face);
});
