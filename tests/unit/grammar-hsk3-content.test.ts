import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate, HSK3 } from "../../scripts/gramatica-validar.mjs";

const data = JSON.parse(readFileSync(new URL("../../contenido/gramatica/hsk-3.json", import.meta.url), "utf8"));

test("gramática HSK 3: el contenido pasa el validador", () => {
  assert.equal(data.metadata.level, 3);
  assert.deepEqual(validate(data).errors, []);
});

test("gramática HSK 3: 30 puntos de 12 ejercicios, con Banco de palabras y 2–3 trampas", () => {
  assert.equal(data.points.length, 30);
  for (const p of data.points) {
    assert.equal(p.items.length, 12, `${p.id} con ${p.items.length} ejercicios`);
    assert.ok(p.items.some((it: { type: string }) => it.type === "banco"), `${p.id} sin Banco`);
    for (const it of p.items) if (it.type === "ordena" || it.type === "transforma") assert.ok(it.traps?.length >= 2, `${it.id} sin trampas`);
  }
});

test("gramática HSK 3: usa buena parte de las palabras nuevas de HSK 3", () => {
  const r = validate(data);
  const covered = [...HSK3].filter((w) => r.used.has(w)).length;
  assert.ok(covered / HSK3.size >= 0.4, `cobertura ${covered}/${HSK3.size}`);
});
