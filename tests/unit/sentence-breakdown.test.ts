import assert from "node:assert/strict";
import { test } from "node:test";
import { questionsOf } from "../../src/lib/grammar-levels.ts";
import { BREAKDOWNS, CONTENT_LABELS, examplesOf, GRAMMAR_LABELS } from "../../src/lib/sentence-breakdown.ts";

const items = new Map(questionsOf(1).map((q) => [q.item.id, q.item]));
const labels = new Set<string>([...CONTENT_LABELS, ...GRAMMAR_LABELS]);

test("«Descompón»: están todas las frases del piloto, una sola vez, y están todas sus piezas en orden", () => {
  assert.deepEqual(BREAKDOWNS.map((b) => b.id).sort(), [...items.keys()].sort());
  for (const b of BREAKDOWNS) assert.deepEqual(b.piezas.map((p) => p.zh), items.get(b.id)?.pieces, b.id);
});

test("«Descompón»: etiquetas de la lista cerrada y textos cortos y completos", () => {
  for (const b of BREAKDOWNS) {
    for (const p of b.piezas) {
      if (p.zh === "，") continue;
      assert.ok(labels.has(p.etiqueta), `${b.id}: «${p.etiqueta}»`);
      assert.ok(p.significa && p.clase && p.aqui, `${b.id} ${p.zh}`);
      assert.ok(p.significa.length <= 24 && p.aqui.length <= 80, `${b.id} ${p.zh}: muy largo`);
    }
    assert.ok(b.molde && b.porque.length <= 200, `${b.id}: porque ${b.porque.length}`);
  }
});

test("«Descompón»: los ejemplos existen, no son la propia frase y llevan las piezas de gramática del molde", () => {
  for (const b of BREAKDOWNS) {
    const examples = examplesOf(b);
    assert.equal(examples.length, b.ejemplos.length, b.id);
    assert.equal(new Set(b.ejemplos).size, b.ejemplos.length, b.id);
    // «很 / 非常» y «去 / 来» son alternativas: basta una.
    const needed = b.molde.split("+").map((part) => part.match(/\p{Script=Han}+/gu) ?? []).filter((options) => options.length);
    for (const e of examples) {
      assert.notEqual(e.id, b.id);
      for (const options of needed) assert.ok(options.some((zh) => e.pieces.includes(zh)), `${b.id}: ${e.pieces.join("")} no lleva ${options.join("/")}`);
    }
  }
});
