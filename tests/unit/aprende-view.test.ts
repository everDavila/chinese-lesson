// node --experimental-strip-types --test tests/unit/  (npm run test:unit)
import assert from "node:assert/strict";
import { test } from "node:test";
import { collectionState, orderCollections, percent, studiedOf } from "../../src/lib/aprende-view.ts";

test("estudiadas suma dominadas y en progreso, sin pasarse del total", () => {
  assert.equal(studiedOf({ total: 10, mastered: 3, inProgress: 4 }), 7);
  assert.equal(studiedOf({ total: 10, mastered: 8, inProgress: 8 }), 10);
  assert.equal(studiedOf({ total: 10, mastered: 0, inProgress: 0 }), 0);
});

test("el porcentaje respeta el 0 y el 100 y no divide entre cero", () => {
  assert.equal(percent(0, 20), 0);
  assert.equal(percent(20, 20), 100);
  assert.equal(percent(5, 0), 0);
  assert.equal(percent(30, 20), 100);
});

test("estado de una colección", () => {
  assert.equal(collectionState({ total: 5, mastered: 0, inProgress: 0 }), "new");
  assert.equal(collectionState({ total: 5, mastered: 0, inProgress: 1 }), "started");
  assert.equal(collectionState({ total: 5, mastered: 5, inProgress: 0 }), "done");
});

test("orden: empezadas, nuevas, completas; por título dentro de cada grupo", () => {
  const t = (title: string, mastered: number, inProgress: number) => ({ title, words: 5, mastered, inProgress });
  const out = orderCollections([t("Z nueva", 0, 0), t("B hecha", 5, 0), t("A nueva", 0, 0), t("M empezada", 1, 1)]);
  assert.deepEqual(out.map((x) => x.title), ["M empezada", "A nueva", "Z nueva", "B hecha"]);
});
