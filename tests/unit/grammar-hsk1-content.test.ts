import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate, HSK1 } from "../../scripts/gramatica-validar.mjs";

const data = JSON.parse(readFileSync(new URL("../../contenido/gramatica/hsk-1.json", import.meta.url), "utf8"));

test("gramática HSK 1: el contenido pasa el validador", () => {
  const r = validate(data);
  assert.deepEqual(r.errors, []);
});

test("gramática HSK 1: 12 puntos, cada uno con los cuatro tipos", () => {
  assert.equal(data.points.length, 12);
  for (const p of data.points) {
    const types = new Set(p.items.map((i: { type: string }) => i.type));
    for (const t of ["ordena", "elige", "al-reves", "traza"]) assert.ok(types.has(t), `${p.id} sin ${t}`);
  }
});

test("gramática HSK 1: cubre al menos el 85 % del vocabulario", () => {
  const r = validate(data);
  const covered = [...HSK1].filter((w) => r.used.has(w)).length;
  assert.ok(covered / HSK1.size >= 0.85, `cobertura ${covered}/${HSK1.size}`);
});
