// npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { findStruggles, toAnswerRow, wrongOption, type PastAnswer } from "../../src/lib/answer-memory.ts";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const buy = { id: id(1), hanzi: "买", pinyin: "mǎi" };
const sell = { id: id(2), hanzi: "卖", pinyin: "mài" };
const book = { id: id(3), hanzi: "书", pinyin: "shū" };
const now = new Date("2026-12-28T12:00:00Z");
const at = (day: number, hour = 15) => `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;

const past = (over: Partial<PastAnswer>): PastAnswer => ({ exercise: "escuchar", senseId: buy.id, item: null, hit: false, kind: "tone", chosenSense: sell.id, chosen: null, expected: null, at: at(20), ...over });
const hit = (over: Partial<PastAnswer>) => past({ hit: true, kind: null, chosenSense: null, ...over });

test("al oír, distingue si solo cambiaba el tono; al leer el significado, es otra palabra", () => {
  assert.equal(wrongOption(buy, sell, true).kind, "tone");
  assert.equal(wrongOption(buy, book, true).kind, "sound");
  assert.equal(wrongOption(buy, sell).kind, "word");
  assert.equal(wrongOption(buy, sell).chosen, "卖 mài");
});

const input = { exercise: "escuchar" as const, sessionId: id(9), senseId: buy.id, hit: false, detail: wrongOption(buy, sell, true) };

test("la fila de un fallo lleva su tipo; la de un acierto no lleva detalle", () => {
  const miss = toAnswerRow(input, id(10), at(20), now);
  assert.equal(miss?.error_kind, "tone");
  assert.equal(miss?.chosen_sense, sell.id);
  const right = toAnswerRow({ ...input, hit: true }, id(10), at(20), now);
  assert.deepEqual([right?.error_kind, right?.chosen_sense, right?.chosen, right?.expected], [null, null, null, null]);
});

test("rechaza lo que no tiene forma: sin tipo de error, sin palabra ni consigna, ids falsos", () => {
  assert.equal(toAnswerRow({ ...input, detail: undefined }, id(10), at(20), now), null);
  assert.equal(toAnswerRow({ ...input, senseId: undefined }, id(10), at(20), now), null);
  assert.equal(toAnswerRow({ ...input, senseId: "n3" }, id(10), at(20), now), null);
  assert.equal(toAnswerRow(input, "x", at(20), now), null);
  assert.equal(toAnswerRow({ ...input, exercise: "otro" as never }, id(10), at(20), now), null);
});

test("una opción inventada (solo pinyin) no se guarda como palabra, y el futuro se recorta a ahora", () => {
  const row = toAnswerRow({ ...input, detail: { kind: "tone", chosenSense: "tono:mái", chosen: "mái" } }, id(10), "2030-01-01T00:00:00Z", now);
  assert.equal(row?.chosen_sense, null);
  assert.equal(row?.chosen, "mái");
  assert.equal(row?.at, now.toISOString());
});

test("tres fallos el mismo día no bastan; en dos días, sí, y el par vale en ambos sentidos", () => {
  assert.deepEqual(findStruggles([past({ at: at(20, 14) }), past({ at: at(20, 15) }), past({ at: at(20, 16) })]), []);
  const [s, ...rest] = findStruggles([past({ at: at(20) }), past({ at: at(21) }), past({ senseId: sell.id, chosenSense: buy.id, exercise: "elegir", at: at(21, 16) }), hit({ at: at(19) })]);
  assert.equal(rest.length, 0);
  assert.equal(s.type, "pair");
  assert.deepEqual([s.misses, s.attempts], [3, 4]);
  assert.deepEqual(s.senses, [buy.id, sell.id]);
});

test("el día es el de Lima: las 02:00 UTC todavía son la noche anterior", () => {
  assert.deepEqual(findStruggles([past({ at: at(20, 20) }), past({ at: at(20, 22) }), past({ at: at(21, 2) })]), []);
});

test("sale con tres aciertos seguidos, y vuelve a entrar si se falla otra vez", () => {
  const misses = [past({ at: at(18) }), past({ at: at(19) }), past({ at: at(20) })];
  const hits = [hit({ at: at(21, 14) }), hit({ at: at(21, 15), senseId: sell.id }), hit({ at: at(21, 16) })];
  assert.equal(findStruggles([...misses, ...hits.slice(0, 2)]).length, 1);
  assert.equal(findStruggles([...misses, ...hits]).length, 0);
  assert.equal(findStruggles([...misses, ...hits, past({ at: at(22) })]).length, 1);
});

test("Tonos agrupa por par de tonos aunque sean palabras distintas", () => {
  const tone = (senseId: string, expected: string, chosen: string, day: number) => past({ exercise: "tonos", senseId, chosenSense: null, expected, chosen, at: at(day) });
  const [s] = findStruggles([tone(id(1), "3-4", "2-4", 20), tone(id(2), "2", "3", 21), tone(id(3), "1-3", "1-2", 22), tone(id(4), "1", "4", 22)]);
  assert.equal(s.type, "tones");
  assert.deepEqual(s.tones, [2, 3]);
  assert.deepEqual([...s.senses].sort(), [id(1), id(2), id(3)]);
  assert.deepEqual([s.misses, s.attempts], [3, 3]);
});

test("Gramática agrupa las consignas de un mismo punto", () => {
  const g = (item: string, day: number, over = {}) => past({ exercise: "gramatica", senseId: null, chosenSense: null, kind: "incorrect", item, at: at(day), ...over });
  const [s] = findStruggles([g("mei-1", 20), g("mei-2", 21), g("mei-1", 22), g("mei-2", 19, { hit: true, kind: null }), g("dou-1", 22)]);
  assert.equal(s.point, "mei");
  assert.deepEqual([s.misses, s.attempts], [3, 4]);
});

test("una palabra que falla sola en un ejercicio (Pinyin) se dice por palabra", () => {
  const [s] = findStruggles([20, 21, 22].map((d) => past({ exercise: "pinyin", chosenSense: null, chosen: "mai", kind: "tone", at: at(d) })));
  assert.equal(s.type, "word");
  assert.equal(s.exercise, "pinyin");
});

test("un par de tonos sale de la lista con tres aciertos seguidos, guardados como los guarda la app", () => {
  const stored = (expected: string, chosen: string, day: number): PastAnswer => {
    const row = toAnswerRow({ exercise: "tonos", sessionId: id(9), senseId: buy.id, hit: chosen === expected, detail: { kind: "tone", chosen, expected } }, id(10), at(day), now);
    assert.ok(row);
    return { exercise: row.exercise, senseId: row.sense_id, item: row.item, hit: row.hit, kind: row.error_kind, chosenSense: row.chosen_sense, chosen: row.chosen, expected: row.expected, at: row.at };
  };
  const misses = [stored("2", "3", 20), stored("2-4", "3-4", 21), stored("3", "2", 22)];
  const hits = [stored("2", "2", 23), stored("3-1", "3-1", 24), stored("2", "2", 25)];
  assert.deepEqual(findStruggles(misses).map((x) => x.key), ["t:2-3"]);
  assert.deepEqual(findStruggles([...misses, ...hits.slice(0, 2)]).map((x) => [x.misses, x.attempts]), [[3, 5]]);
  assert.deepEqual(findStruggles([...misses, ...hits]), []);
  // Acertar otros tonos no cuenta como haber superado este par.
  assert.equal(findStruggles([...misses, stored("1", "1", 23), stored("4", "4", 24), stored("1-4", "1-4", 25)]).length, 1);
});
