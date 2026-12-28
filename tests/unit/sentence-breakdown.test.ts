import assert from "node:assert/strict";
import { test } from "node:test";
import { questionsOf } from "../../src/lib/grammar-levels.ts";
import { BLOCK_ROLES, BREAKDOWNS, CONTENT_LABELS, examplesOf, familyOf, GRAMMAR_LABELS, reminderOf, REMINDERS, shortMeaning } from "../../src/lib/sentence-breakdown.ts";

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

test("«Estructura»: los bloques cubren todas las piezas de cada frase, con papeles de la lista cerrada", () => {
  for (const b of BREAKDOWNS) {
    assert.equal(b.bloques.reduce((n, x) => n + x.piezas, 0), b.piezas.length, b.id);
    assert.ok(b.bloques.length >= 2, `${b.id}: un solo bloque no enseña nada`);
    for (const x of b.bloques) assert.ok((BLOCK_ROLES as readonly string[]).includes(x.papel) && x.piezas > 0, `${b.id}: «${x.papel}»`);
  }
  const used = new Set(BREAKDOWNS.flatMap((b) => b.bloques.map((x) => x.papel)));
  assert.deepEqual(BLOCK_ROLES.filter((r) => !used.has(r)), [], "papeles sin usar");
});

test("«Estructura»: toda clase de palabra del contenido tiene su color", () => {
  for (const b of BREAKDOWNS) for (const p of b.piezas) if (p.etiqueta) assert.ok(familyOf(p.clase), `${b.id}: «${p.clase}»`);
});

test("«Recuerda»: uno por punto, con un par ✗ / ✓ distinto y sin trampa", () => {
  assert.equal(new Set(REMINDERS.map((r) => r.punto)).size, REMINDERS.length);
  for (const id of ["hen-adjetivo-ordena-3", "le-completado-ordena-2", "zai-lugar-ordena-1"]) {
    const r = reminderOf(id);
    assert.ok(r, id);
    assert.notEqual(r.wrong, r.right);
  }
  assert.deepEqual([reminderOf("hen-adjetivo-ordena-3")?.wrong, reminderOf("hen-adjetivo-ordena-3")?.right], ["那个超市是便宜。", "那个超市很便宜。"]);
  // El par escrito a mano solo cambia el orden: las mismas piezas que la frase buena.
  for (const r of REMINDERS) if (r.mal) assert.deepEqual([...r.mal].sort(), [...(items.get(r.frase)?.pieces ?? [])].sort(), r.punto);
});

test("El significado de la ficha es corto", () => {
  assert.deepEqual(["bueno, entretenido", "(medida de libros)", "baozi (pan relleno)", "(varias personas)"].map(shortMeaning), ["bueno", "medida", "baozi", "varias personas"]);
});
