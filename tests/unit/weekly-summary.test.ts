import assert from "node:assert/strict";
import { test } from "node:test";
import type { PastAnswer } from "../../src/lib/answer-memory.ts";
import { buildWeek, durationText, lastClosedWeek, mondayOf, parseWeek, totalText, weekGlance } from "../../src/lib/weekly-summary.ts";

const START = "2027-01-04";
/** Mediodía en Lima, con el formato de Postgres. */
const at = (day: string, hour = 17) => `${day}T${String(hour).padStart(2, "0")}:00:00+00:00`;
const min = (day: string, m: number, hour?: number) => ({ started_at: at(day, hour), active_ms: m * 60_000 });
const none = { sessions: [], events: [], answers: [] };

test("la semana va de lunes a domingo y solo se resume cuando terminó", () => {
  assert.equal(mondayOf("2027-01-04"), "2027-01-04");
  assert.equal(mondayOf("2027-01-10"), "2027-01-04");
  assert.equal(lastClosedWeek("2027-01-10"), "2026-12-28");
  assert.equal(lastClosedWeek("2027-01-11"), "2027-01-04");
});

test("una semana pedida mal, en curso o futura cae en la última cerrada", () => {
  for (const v of [undefined, "hola", "2027-13-45", "2027-01-12", "2030-01-01"]) assert.equal(parseWeek(v, "2027-01-13"), "2027-01-04", v);
  assert.equal(parseWeek("2026-12-30", "2027-01-13"), "2026-12-28");
});

test("los minutos se cortan a medianoche de Lima, no de UTC", () => {
  const w = buildWeek(START, { ...none, sessions: [
    { started_at: "2027-01-04T04:59:00Z", active_ms: 600_000 }, // domingo 3, 23:59 en Lima
    { started_at: "2027-01-04T05:00:00Z", active_ms: 300_000 }, // lunes 4, 0:00
    { started_at: "2027-01-11T04:59:00Z", active_ms: 420_000 }, // domingo 10, 23:59
    { started_at: "2027-01-11T05:00:00Z", active_ms: 900_000 }, // lunes 11
  ] });
  assert.deepEqual(w.days.map((d) => d.minutes), [5, 0, 0, 0, 0, 0, 7]);
  assert.deepEqual([w.activeDays, w.minutes, w.previousMinutes], [2, 12, 10]);
});

test("un rato de segundos cuenta como un día; las sesiones sin tiempo, no", () => {
  const w = buildWeek(START, { ...none, sessions: [{ started_at: at("2027-01-05"), active_ms: 9000 }, min("2027-01-06", 0)] });
  assert.deepEqual([w.activeDays, w.minutes, w.previousMinutes], [1, 1, null]);
});

test("palabras nuevas y las que ahora sí recuerda", () => {
  const e = (sense_id: string, outcome: string, day: string, hour?: number) => ({ sense_id, outcome, at: at(day, hour) });
  const w = buildWeek(START, { ...none, events: [
    e("vieja", "correct", "2026-12-20"), e("vieja", "correct", "2026-12-21"), e("vieja", "correct", "2027-01-05"), // ya la sabía
    e("fallada", "wrong", "2026-12-20"), e("fallada", "correct", "2027-01-05"), e("fallada", "correct", "2027-01-06"), // ahora sí
    e("nueva", "correct", "2027-01-05"), // nueva, un solo acierto
    e("olvidada", "correct", "2027-01-05", 14), e("olvidada", "correct", "2027-01-05", 15), e("olvidada", "wrong", "2027-01-06"), // nueva, no la recuerda
    e("despues", "correct", "2027-01-11", 6), e("despues", "correct", "2027-01-12"), // ya es otra semana
  ] });
  assert.deepEqual([w.newWords, w.nowKnown], [2, 1]);
});

const miss = (senseId: string, day: string): PastAnswer => ({ exercise: "pinyin", senseId, item: null, hit: false, kind: "syllable", chosenSense: null, chosen: null, expected: null, at: at(day) });
const hit = (senseId: string, day: string): PastAnswer => ({ ...miss(senseId, day), hit: true, kind: null });
const threeMisses = (id: string) => [miss(id, "2026-12-28"), miss(id, "2026-12-29"), miss(id, "2026-12-30")];

test("lo que costaba y se acertó tres veces pasa a «Ya no te cuesta»; el resto sigue", () => {
  const w = buildWeek(START, { ...none, answers: [...threeMisses("a"), hit("a", "2027-01-05"), hit("a", "2027-01-06"), hit("a", "2027-01-07"), ...threeMisses("b"), hit("b", "2027-01-05")] });
  assert.deepEqual(w.beaten.map((s) => s.senses[0]), ["a"]);
  assert.deepEqual(w.still.map((s) => s.senses[0]), ["b"]);
});

test("lo respondido después del domingo no cambia una semana cerrada", () => {
  const answers = [...threeMisses("a"), hit("a", "2027-01-11"), hit("a", "2027-01-12"), hit("a", "2027-01-13")];
  const w = buildWeek(START, { ...none, answers });
  assert.deepEqual([w.beaten.length, w.still.length], [0, 1]);
  assert.equal(buildWeek("2027-01-11", { ...none, answers }).beaten.length, 1);
});

test("como mucho tres cosas que cuestan", () => {
  assert.equal(buildWeek(START, { ...none, answers: ["a", "b", "c", "d"].flatMap(threeMisses) }).still.length, 3);
});

test("la frase del total compara solo si hubo semana anterior", () => {
  assert.equal(durationText(125), "2 h 5 min");
  assert.equal(durationText(120), "2 h");
  assert.equal(totalText({ minutes: 125, previousMinutes: 95 }), "2 h 5 min en total, 30 min más que la semana anterior.");
  assert.equal(totalText({ minutes: 9, previousMinutes: 70 }), "9 min en total, 1 h 1 min menos que la semana anterior.");
  assert.equal(totalText({ minutes: 9, previousMinutes: 9 }), "9 min en total, igual que la semana anterior.");
  assert.equal(totalText({ minutes: 9, previousMinutes: null }), "9 min en total.");
});

test("las palabras conocidas en una clase cuentan como nuevas, una sola vez", () => {
  const met = (sense_id: string, day: string) => ({ sense_id, at: at(day) });
  const event = { sense_id: "a", outcome: "correct", at: at("2027-01-06") };
  const w = buildWeek(START, { ...none, events: [event], met: [met("a", "2027-01-05"), met("b", "2027-01-05"), met("c", "2026-12-30"), met("d", "2027-01-12")] });
  assert.equal(w.newWords, 2);
  // Conocida la semana anterior y repasada en esta: ya no es nueva.
  assert.equal(buildWeek(START, { ...none, events: [event], met: [met("a", "2026-12-30")] }).newWords, 0);
});

test("el aviso de Inicio resume la última semana cerrada y calla si no hubo práctica", () => {
  assert.deepEqual(weekGlance("2027-01-13", [min("2027-01-05", 20), min("2027-01-06", 15), min("2027-01-12", 30)]), { days: 2, minutes: 35 });
  assert.equal(weekGlance("2027-01-13", [min("2027-01-12", 30)]), null);
});
