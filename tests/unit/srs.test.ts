// npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { afterOtherMiss, dismissedState, nextState, NOT_READING } from "../../src/lib/srs.ts";

const now = new Date("2026-11-10T12:00:00Z");
const days = (d: Date | null) => (d ? (d.getTime() - now.getTime()) / 86_400_000 : null);

test("fallar en algo que no es leerla no baja la tarjeta que ya se ganó sus días", () => {
  assert.equal(afterOtherMiss({ stage: "mastered", intervalDays: 35 }, now), null);
  assert.equal(afterOtherMiss({ stage: "seen", intervalDays: 1 }, now), null);
  assert.equal(afterOtherMiss({ stage: "mastered", intervalDays: 30, lastOutcome: "known" }, now), null);
  assert.equal(afterOtherMiss({ stage: "dismissed", intervalDays: 0 }, now), null);
});

test("fallar en algo que no es leerla la que apenas empieza, o la que nunca vio, la trae en minutos", () => {
  for (const prev of [null, { stage: "seen", intervalDays: 0 } as const, { stage: "fragile", intervalDays: 0 } as const]) {
    const n = afterOtherMiss(prev, now);
    assert.equal(n?.stage, "fragile");
    assert.equal(n?.dueAt?.getTime(), now.getTime() + 600_000);
  }
});

test("oír, ordenar y teclear no son leer la palabra; elegir su significado, «Completar» y el pinyin, sí", () => {
  for (const e of ["escuchar", "frases", "ordenar", "teclear"]) assert.ok(NOT_READING.includes(e), e);
  for (const e of ["elegir", "completar", "pinyin", "sonidos"]) assert.ok(!NOT_READING.includes(e), e);
});

test("primer acierto: vista, vuelve mañana", () => {
  const n = nextState(null, "correct", 3, now);
  assert.equal(n.stage, "seen");
  assert.equal(n.intervalDays, 1);
  assert.equal(days(n.dueAt), 1);
});

test("aciertos seguidos suben la escalera y acaban dominada", () => {
  let s = nextState(null, "correct", 3, now);
  const seen = [s.intervalDays];
  for (let i = 0; i < 3; i++) {
    s = nextState(s, "correct", 3, now);
    seen.push(s.intervalDays);
  }
  assert.deepEqual(seen, [1, 3, 7, 16]);
  assert.equal(s.stage, "mastered");
});

test("«Fácil» salta un peldaño", () => {
  assert.equal(nextState(null, "correct", 4, now).intervalDays, 3);
});

test("fallar la devuelve a repasar en minutos, frágil", () => {
  const n = nextState({ stage: "mastered", intervalDays: 16 }, "wrong", 2, now);
  assert.equal(n.stage, "fragile");
  assert.equal(n.intervalDays, 0);
  assert.equal(n.dueAt!.getTime() - now.getTime(), 10 * 60_000);
});

test("rendirse cuenta como fallar", () => {
  assert.equal(nextState(null, "gave_up", 1, now).stage, "fragile");
});

test("«ya la sé»: dominada y vuelve a los 30 días", () => {
  const n = nextState(null, "known", null, now);
  assert.equal(n.stage, "mastered");
  assert.equal(days(n.dueAt), 30);
  assert.equal(n.keepKnown, true);
});

// Lo que la base guarda de una palabra en la escalera: etapa, intervalo y última marca «known».
const onLadder = (n: ReturnType<typeof nextState>) => ({ stage: n.stage, intervalDays: n.intervalDays, lastOutcome: "known" });

test("escalera de «ya la sé»: 30 días, 60 más y a la tercera se retira", () => {
  const first = nextState(null, "known", null, now);
  const second = nextState(onLadder(first), "known", null, now);
  assert.equal(days(second.dueAt), 60);
  assert.equal(second.intervalDays, 90);
  const third = nextState(onLadder(second), "known", null, now);
  assert.equal(third.dueAt, null);
  assert.equal(third.stage, "mastered");
  assert.equal(third.keepKnown, true);
});

test("al volver, valorar «Bien» o «Fácil» cuenta como «ya la sé»", () => {
  const first = nextState(null, "known", null, now);
  for (const rating of [3, 4]) {
    const n = nextState(onLadder(first), "correct", rating, now);
    assert.equal(days(n.dueAt), 60);
    assert.equal(n.keepKnown, true);
  }
  const retired = nextState(onLadder(nextState(onLadder(first), "known", null, now)), "correct", 4, now);
  assert.equal(retired.dueAt, null);
});

test("al volver, «Otra vez» o «Me costó» reinician la escalera", () => {
  const first = nextState(null, "known", null, now);
  for (const outcome of ["wrong", "gave_up"] as const) {
    const n = nextState(onLadder(first), outcome, 1, now);
    assert.equal(n.stage, "fragile");
    assert.equal(n.intervalDays, 0);
    assert.ok(!n.keepKnown);
  }
  // Y tras reiniciar, un nuevo «ya la sé» empieza otra vez en 30 días.
  const again = nextState({ stage: "fragile", intervalDays: 0, lastOutcome: "wrong" }, "known", null, now);
  assert.equal(days(again.dueAt), 30);
});

test("una palabra fuera de la escalera no se retira por acertar", () => {
  const n = nextState({ stage: "mastered", intervalDays: 35, lastOutcome: "correct" }, "correct", 3, now);
  assert.equal(n.intervalDays, 80);
  assert.ok(n.dueAt);
  assert.ok(!n.keepKnown);
});

test("«no me la preguntes»: fuera de la cola y no vuelve aunque practique", () => {
  const d = dismissedState({ stage: "fragile", intervalDays: 3 });
  assert.equal(d.dueAt, null);
  const after = nextState({ stage: d.stage, intervalDays: d.intervalDays }, "correct", 4, now);
  assert.equal(after.stage, "dismissed");
  assert.equal(after.dueAt, null);
});

test("el intervalo no pasa del último peldaño", () => {
  assert.equal(nextState({ stage: "mastered", intervalDays: 180 }, "correct", 4, now).intervalDays, 180);
});
