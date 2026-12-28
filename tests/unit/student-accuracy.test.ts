import assert from "node:assert/strict";
import { test } from "node:test";
import { accuracyBySkill } from "../../src/lib/student-accuracy.ts";

const e = (skill: string, outcome: string, rating: number | null = null) => ({ skill, outcome, rating });

test("los fallos de Emparejar no cuentan: sus aciertos no quedan como intento", () => {
  const cards = [e("recognize", "correct", 3), e("recognize", "correct", 4), e("recognize", "known"), e("recognize", "wrong", 2)];
  const [recognize] = accuracyBySkill([...cards, e("recognize", "wrong"), e("recognize", "wrong")]);
  assert.deepEqual(recognize, { skill: "recognize", attempts: 4, correct: 3, percent: 75 });
});

test("al escribir cuentan todos, también sin valoración, y rendirse es fallo", () => {
  const [, write] = accuracyBySkill([e("write", "correct"), e("write", "wrong"), e("write", "gave_up"), e("write", "known")]);
  assert.deepEqual(write, { skill: "write", attempts: 4, correct: 2, percent: 50 });
});

test("solo con Emparejar no hay porcentaje, en vez de un 0 %", () => {
  assert.deepEqual(accuracyBySkill([e("recognize", "wrong")])[0], { skill: "recognize", attempts: 0, correct: 0, percent: null });
});
