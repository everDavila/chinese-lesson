import assert from "node:assert/strict";
import { test } from "node:test";
import { questionsOf } from "../../src/lib/grammar-levels.ts";
import { BLOCK_ROLES, BREAKDOWNS, changedPart, CONTENT_LABELS, examplesOf, familyOf, GRAMMAR_LABELS, reminderOf, REMINDERS, shortMeaning } from "../../src/lib/sentence-breakdown.ts";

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
      assert.ok(p.significa.length <= 26 && p.aqui.length <= 80, `${b.id} ${p.zh}: muy largo`);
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

test("«Recuerda»: uno por punto, en los 12, con un par ✗ / ✓ que cambia una sola cosa", () => {
  const points = new Set(questionsOf(1).map((q) => q.point.id));
  assert.deepEqual(REMINDERS.map((r) => r.punto).sort(), [...points].sort());
  for (const b of BREAKDOWNS) {
    const r = reminderOf(b.id);
    assert.ok(r, b.id);
    assert.notEqual(r.wrong, r.right);
    assert.ok((r.note ?? "").length <= 70, b.id);
  }
  assert.deepEqual([reminderOf("hen-adjetivo-ordena-3")?.wrong, reminderOf("hen-adjetivo-ordena-3")?.right], ["那个超市是便宜。", "那个超市很便宜。"]);
  // El par escrito a mano parte de la frase buena: sobra, falta o cambia una pieza como mucho, o solo el orden.
  for (const r of REMINDERS) {
    if (!r.mal) continue;
    const right = items.get(r.frase)?.pieces ?? [];
    const count = (list: readonly string[], zh: string) => list.filter((x) => x === zh).length;
    const extra = (a: readonly string[], b: readonly string[]) => [...new Set(a)].reduce((n, zh) => n + Math.max(0, count(a, zh) - count(b, zh)), 0);
    assert.ok(extra(r.mal, right) <= 1 && extra(right, r.mal) <= 1, `${r.punto}: ${r.mal.join("")} / ${right.join("")}`);
  }
});

test("El significado de la ficha es corto", () => {
  assert.deepEqual(["bueno, entretenido", "(clasificador de libros)", "baozi (pan relleno)", "(varias personas)"].map(shortMeaning), ["bueno", "clasificador", "baozi", "varias personas"]);
});

test("«Recuerda» subraya solo lo que le faltaba a la frase, y nada si cambia el orden", () => {
  assert.deepEqual(changedPart("外边有一只狗。", "外边有一狗。"), ["外边有一", "只", "狗。"]);
  assert.deepEqual(changedPart("那个超市很便宜。", "那个超市是便宜。"), ["那个超市", "很", "便宜。"]);
  assert.deepEqual(changedPart("我们下班去外边吃晚饭。", "我们下班去吃晚饭外边。"), ["我们下班去外边吃晚饭。", "", ""]);
  assert.deepEqual(changedPart("这些字对不对？", "这些字对不对吗？"), ["这些字对不对？", "", ""]);
  for (const r of REMINDERS) {
    const { right, wrong } = reminderOf(r.frase)!;
    assert.equal(changedPart(right, wrong).join(""), right, r.punto);
  }
});
