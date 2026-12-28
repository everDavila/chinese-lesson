import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate, HSK2 } from "../../scripts/gramatica-validar.mjs";

const data = JSON.parse(readFileSync(new URL("../../contenido/gramatica/hsk-2.json", import.meta.url), "utf8"));

test("gramática HSK 2: el contenido pasa el validador", () => {
  assert.equal(data.metadata.level, 2);
  const r = validate(data);
  assert.deepEqual(r.errors, []);
});

test("gramática HSK 2: 24 puntos; cada Ordena y Transforma trae su trampa", () => {
  assert.equal(data.points.length, 24);
  for (const p of data.points) {
    assert.ok(p.items.length >= 10, `${p.id} con ${p.items.length} ejercicios`);
    for (const it of p.items) if (it.type === "ordena" || it.type === "transforma") assert.ok(it.trap?.piece, `${it.id} sin trampa`);
  }
});

test("gramática HSK 2: usa la mayoría de las palabras nuevas de HSK 2", () => {
  const r = validate(data);
  const covered = [...HSK2].filter((w) => r.used.has(w)).length;
  assert.ok(covered / HSK2.size >= 0.6, `cobertura ${covered}/${HSK2.size}`);
});

// Estos seis tenían el hueco una pieza antes: el porqué hablaba de otra palabra.
test("gramática HSK 2: el hueco cae en la palabra de la que habla el porqué", () => {
  type Item = { id: string; pieces: string[]; gap?: number; error?: { index: number } };
  const items: Item[] = data.points.flatMap((p: { items: Item[] }) => p.items);
  const at = (id: string) => { const i = items.find((x) => x.id === id)!; return i.pieces[i.gap ?? i.error!.index]; };
  assert.deepEqual(
    ["yijing-le-elige-2", "shiliang-elige-1", "shiliang-error-1", "de-estado-error-1", "resultado-elige-1", "ci-error-1"].map(at),
    ["了", "分钟", "半", "得", "完", "次"],
  );
});
