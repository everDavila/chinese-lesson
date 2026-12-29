import assert from "node:assert/strict";
import { test } from "node:test";
import { alignMatch, buildReinforcement, buildRounds, clash, displayMeaning, layoutRound, pickSpares, rowMeaning, seedFrom, seededRng, shuffled, tap, type PairCard } from "../../src/lib/pairing.ts";

const cards = (n: number): PairCard[] => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, hanzi: `字${i}`, meaning: `significado ${i}` }));

test("rondas de 5; el resto corto se suma a la anterior", () => {
  assert.deepEqual(buildRounds(cards(10)).map((r) => r.length), [5, 5]);
  assert.deepEqual(buildRounds(cards(11)).map((r) => r.length), [5, 6]);
  assert.deepEqual(buildRounds(cards(12)).map((r) => r.length), [5, 7]);
  assert.deepEqual(buildRounds(cards(13)).map((r) => r.length), [5, 5, 3]);
});

test("descarta hanzi o significados repetidos", () => {
  const rounds = buildRounds([
    { id: "a", hanzi: "是", meaning: "ser" },
    { id: "b", hanzi: "是", meaning: "afirmar" },
    { id: "c", hanzi: "有", meaning: "Ser " },
    { id: "d", hanzi: "好", meaning: "bueno" },
  ]);
  assert.deepEqual(rounds.flat().map((c) => c.id), ["a", "d"]);
});

test("sin dos pares distintos no hay ejercicio", () => {
  assert.deepEqual(buildRounds(cards(1)), []);
  assert.deepEqual(buildRounds([{ id: "a", hanzi: "是", meaning: "" }, { id: "b", hanzi: "有", meaning: "tener" }]), []);
});

test("el barajado con semilla es estable y conserva los elementos", () => {
  const seed = seedFrom("a,b,c");
  assert.deepEqual(shuffled([1, 2, 3, 4, 5], seededRng(seed)), shuffled([1, 2, 3, 4, 5], seededRng(seed)));
  assert.deepEqual([...shuffled([1, 2, 3, 4, 5], seededRng(7))].sort(), [1, 2, 3, 4, 5]);
});

test("la columna derecha nunca repite el orden de la izquierda", () => {
  for (let s = 0; s < 200; s++) {
    const { left, right } = layoutRound(cards(4), seededRng(s));
    assert.notDeepEqual(right.map((c) => c.id), left.map((c) => c.id));
    assert.deepEqual([...right.map((c) => c.id)].sort(), [...left.map((c) => c.id)].sort());
  }
});

test("toques: seleccionar, cambiar, quitar, acertar y fallar", () => {
  assert.deepEqual(tap(null, "left", "a"), { pick: { side: "left", id: "a" } });
  assert.deepEqual(tap({ side: "left", id: "a" }, "left", "b"), { pick: { side: "left", id: "b" } });
  assert.deepEqual(tap({ side: "left", id: "a" }, "left", "a"), { pick: null });
  assert.deepEqual(tap({ side: "left", id: "a" }, "right", "a"), { pick: null, matched: "a" });
  assert.deepEqual(tap({ side: "left", id: "a" }, "right", "b"), { pick: null, mistake: "a" });
  assert.deepEqual(tap({ side: "right", id: "b" }, "left", "a"), { pick: null, mistake: "b" });
});

test("al acertar, el significado pasa a la fila de su hanzi y el desplazado ocupa su hueco", () => {
  const left = cards(4);
  assert.deepEqual(alignMatch(left, ["s2", "s0", "s3", "s1"], "s1"), ["s2", "s1", "s3", "s0"]);
  // Ya alineado o id ajeno: el orden no cambia.
  assert.deepEqual(alignMatch(left, ["s0", "s2", "s1", "s3"], "s0"), ["s0", "s2", "s1", "s3"]);
  assert.deepEqual(alignMatch(left, ["s0", "s1"], "x"), ["s0", "s1"]);
});

test("practicar errores: rondas parejas de hasta cinco, solo con las falladas", () => {
  const all = cards(20);
  const sizes = (n: number) => buildReinforcement(all.slice(0, n), all, seededRng(1)).map((r) => r.length);
  assert.deepEqual([3, 5, 6, 11, 20].map(sizes), [[3], [5], [3, 3], [4, 4, 3], [5, 5, 5, 5]]);
  assert.deepEqual(buildReinforcement(all.slice(0, 6), all, seededRng(1)).flat().map((c) => c.id), ["s0", "s1", "s2", "s3", "s4", "s5"]);
  assert.deepEqual(buildReinforcement([], all, seededRng(1)), []);
});

test("practicar errores: con una o dos se completa hasta tres pares distintos", () => {
  const all = cards(20);
  for (const n of [1, 2]) {
    const [round, ...rest] = buildReinforcement(all.slice(0, n), all, seededRng(3));
    assert.equal(rest.length, 0);
    assert.equal(new Set(round.map((c) => c.id)).size, 3);
    assert.deepEqual(round.slice(0, n), all.slice(0, n));
  }
  assert.equal(buildReinforcement(all.slice(0, 1), all.slice(0, 2), seededRng(3))[0].length, 2);
});

test("el significado se muestra con · y mayúscula inicial", () => {
  assert.equal(displayMeaning("querer; haber de;deber"), "Querer · haber de · deber");
  assert.equal(displayMeaning("él"), "Él");
  assert.equal(displayMeaning(""), "");
});

const word = (hanzi: string, meaning: string): PairCard => ({ id: hanzi, hanzi, meaning });

test("dos palabras que comparten una acepción van a rondas distintas mientras haya sitio", () => {
  assert.ok(clash(word("车", "vehículo; auto"), word("汽车", "auto")));
  assert.ok(clash(word("月", "mes; luna"), word("月亮", "la luna")));
  assert.ok(clash(word("只", "clasificador (para animales)"), word("个", "clasificador")));
  assert.ok(!clash(word("买", "comprar"), word("卖", "vender")));
  const list = [word("车", "vehículo; auto"), word("汽车", "auto"), ...cards(8)];
  const rounds = buildRounds(list);
  assert.deepEqual(rounds.map((r) => r.length), [5, 5]);
  assert.ok(rounds.every((r) => !(r.some((c) => c.id === "车") && r.some((c) => c.id === "汽车"))));
  // En una sola ronda no hay adónde llevarla: se queda.
  assert.equal(buildRounds(list.slice(0, 4))[0].length, 4);
});

test("sobra un significado por ronda, de otra palabra y que no valga para ninguna", () => {
  const all = [word("车", "vehículo; auto"), ...cards(4), word("汽车", "auto"), ...cards(8).slice(4)];
  const rounds = buildRounds(all);
  for (let s = 0; s < 60; s++) {
    const spares = pickSpares(rounds, all, [], seededRng(s));
    rounds.forEach((round, i) => {
      const spare = spares[i]!;
      assert.match(spare.id, /^sobra-/);
      assert.ok(round.every((c) => c.hanzi !== spare.hanzi && !clash(c, spare)));
      const { left, right } = layoutRound(round, seededRng(s), spare);
      assert.equal(left.length, 5);
      assert.equal(right.length, 6);
      assert.ok(left.some((c, k) => c.id !== right[k].id));
    });
  }
  // Una sola ronda: sale de las de reserva; sin reserva, no sobra ninguna.
  assert.equal(pickSpares([all], all, [word("书", "libro")], seededRng(1))[0]?.hanzi, "书");
  assert.deepEqual(pickSpares([all], all, [], seededRng(1)), [null]);
});

test("el significado en su renglón: la primera acepción y las demás que quepan enteras", () => {
  assert.deepEqual(rowMeaning("bonito; que se ve bien; interesante (un libro o una película)"), { main: "bonito", rest: "que se ve bien" });
  assert.deepEqual(rowMeaning("clasificador (para libros)"), { main: "clasificador", rest: "(para libros)" });
  assert.deepEqual(rowMeaning("tú"), { main: "tú", rest: "" });
});
