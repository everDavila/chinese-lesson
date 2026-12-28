import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cardMeta, EMPTY_READINGS, nextReading, parseReadings, READING_LEVELS, toCard, type ReadingCard } from "../../src/lib/reading-list.ts";
import type { Reading } from "../../src/lib/reading.ts";

const load = (f: string) => JSON.parse(readFileSync(`contenido/lecturas/${f}.json`, "utf8"));
const texts = load("muestra").texts as Reading[];
const card = (id: string, level: number): ReadingCard => ({ id, level, title: id, titleEs: id, kind: "Relato", chars: 60 });

test("cada nivel tiene textos, con tipo y largo; ninguno escrito sigue en el plan", () => {
  const cards = texts.map(toCard);
  assert.equal(cardMeta(cards[0]), "Relato · corto · 63 caracteres");
  for (const l of READING_LEVELS) assert.ok(cards.some((c) => c.level === l && c.kind && c.chars > 0));
  const planned = load("plan").texts as { title: string; level: number }[];
  assert.ok(planned.every((p) => !cards.some((c) => c.title === p.title) && READING_LEVELS.some((l) => l === p.level)));
});

test("sigue el primero sin leer del nivel, luego el de los niveles de arriba, y al final el que peor salió", () => {
  const cards = [card("a", 1), card("b", 1), card("c", 2)];
  const next = (level: number, progress: Record<string, [number, number]>) => { const n = nextReading(level, cards, progress); return `${n.card.id}${n.review ? " otra vez" : ""}`; };
  assert.equal(next(1, {}), "a");
  assert.equal(next(1, { a: [3, 3] }), "b");
  assert.equal(next(1, { a: [3, 3], b: [2, 3] }), "c");
  assert.equal(next(2, { c: [3, 3] }), "c otra vez"); // no baja de nivel
  assert.equal(next(1, { a: [3, 3], b: [2, 3], c: [3, 3] }), "b otra vez");
});

test("lo guardado que no se entiende se ignora", () => {
  for (const raw of [null, "", "{", "3", "null"]) assert.deepEqual(parseReadings(raw), EMPTY_READINGS);
  assert.deepEqual(parseReadings(JSON.stringify({ level: 2, progress: { a: [2, 3], b: [4, 3], c: "x", d: [1, 0] } })), { level: 2, progress: { a: [2, 3] } });
  assert.equal(parseReadings(JSON.stringify({ level: 9, progress: null })).level, 1);
});
