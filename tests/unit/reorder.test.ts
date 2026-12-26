import assert from "node:assert/strict";
import { test } from "node:test";
import { moveAnswer, rescramble } from "../../src/lib/reorder.ts";

test("moveAnswer: al repetir, cada opción cambia de sitio", () => {
  const options = ["a", "b", "c", "d"];
  const moved = moveAnswer(options);
  assert.deepEqual([...moved].sort(), options);
  options.forEach((o, i) => assert.notEqual(moved.indexOf(o), i));
  assert.deepEqual(moveAnswer(["a"]), ["a"]);
});

test("rescramble: otro desorden que no deja la frase resuelta", () => {
  const solved = (t: readonly number[]) => t.every((x, i) => x === i);
  // Rotar [1,2,3,0] un puesto la resolvería: se salta esa rotación.
  const out = rescramble([1, 2, 3, 0], solved);
  assert.equal(solved(out), false);
  assert.notDeepEqual(out, [1, 2, 3, 0]);
  assert.deepEqual([...out].sort(), [0, 1, 2, 3]);
});
