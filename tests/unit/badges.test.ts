import assert from "node:assert/strict";
import { test } from "node:test";
import { masteryBadges, nextBadge, skillBadges, streakBadges, tally } from "../../src/lib/badges.ts";

const themes = [
  { id: "a", title: "Familia", words: 4, mastered: 4 },
  { id: "b", title: "Comida", words: 10, mastered: 7 },
  { id: "c", title: "Cuerpo", words: 5, mastered: 0 },
  { id: "d", title: "Vacío", words: 0, mastered: 0 },
  { id: "e", title: "Animales", words: 6, mastered: 4 },
];

test("maestría: se gana al dominar todas; los temas sin palabras no cuentan", () => {
  const b = masteryBadges(themes);
  assert.equal(b.length, 4);
  assert.equal(b.find((x) => x.id === "a")?.earned, true);
  assert.equal(b.find((x) => x.id === "b")?.earned, false);
  assert.equal(b.find((x) => x.id === "b")?.missing, 3);
});

test("maestría: dominadas nunca superan el total", () => {
  const [b] = masteryBadges([{ id: "x", title: "X", words: 3, mastered: 9 }]);
  assert.equal(b.mastered, 3);
  assert.equal(b.missing, 0);
  assert.equal(b.earned, true);
});

test("constancia: usa la mejor racha, no la actual", () => {
  const b = streakBadges(8);
  assert.deepEqual(b.map((x) => x.earned), [true, true, false, false]);
  assert.equal(b[2].missing, 6);
  assert.deepEqual(streakBadges(0).map((x) => x.earned), [false, false, false, false]);
});

test("cuenta de ganadas y totales", () => {
  assert.deepEqual(tally([...masteryBadges(themes), ...streakBadges(3)]), { earned: 2, total: 8 });
});

test("siguiente: la empezada más cercana a completarse; ninguna si no hay empezadas", () => {
  assert.equal(nextBadge(masteryBadges(themes))?.id, "b"); // 7/10 = 0,7 sobre 4/6 = 0,67
  assert.equal(nextBadge(masteryBadges([{ id: "c", title: "Cuerpo", words: 5, mastered: 0 }])), null);
  assert.equal(nextBadge(masteryBadges([{ id: "a", title: "F", words: 4, mastered: 4 }])), null);
});

test("siguiente: a igual fracción gana la que tiene menos por dominar", () => {
  const b = masteryBadges([{ id: "p", title: "P", words: 10, mastered: 5 }, { id: "q", title: "Q", words: 4, mastered: 2 }]);
  assert.equal(nextBadge(b)?.id, "q");
});

test("habilidad: el sello de La radio se gana con los nueve niveles pasados", () => {
  const nine = new Map(Array.from({ length: 9 }, (_, i) => [i + 1, 1] as const));
  assert.deepEqual(skillBadges(new Map()).map((b) => [b.earned, b.passed, b.total]), [[false, 0, 9]]);
  assert.equal(skillBadges(new Map([[1, 3], [2, 1]]))[0].passed, 2);
  assert.equal(skillBadges(nine)[0].earned, true);
  assert.deepEqual(tally(skillBadges(nine)), { earned: 1, total: 1 });
});
