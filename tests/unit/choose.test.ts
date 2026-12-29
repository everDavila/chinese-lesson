import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, overlaps, type ChooseCard } from "../../src/lib/choose.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const c = (id: string, hanzi: string, meaning: string): ChooseCard => ({ id, hanzi, pinyin: id, meaning });
const pool = [c("a", "猫", "gato"), c("b", "狗", "perro"), c("d", "爱", "amar; gustar mucho"), c("e", "喜欢", "gustar"), c("f", "杯子", "taza, vaso"), c("g", "八", "ocho")];

test("cada pregunta lleva la respuesta, hasta cuatro opciones y ninguna repetida", () => {
  for (const q of buildQuestions(pool, seededRng(1))) {
    assert.ok(q.options.some((o) => o.id === q.card.id));
    assert.ok(q.options.length >= 2 && q.options.length <= 4);
    assert.equal(new Set(q.options.map((o) => o.hanzi)).size, q.options.length);
  }
});

test("las direcciones se alternan empezando por hanzi a significado", () => {
  const dirs = buildQuestions(pool, seededRng(1)).map((q) => q.direction);
  assert.equal(dirs[0], "hanzi-meaning");
  assert.equal(dirs[1], "meaning-hanzi");
  assert.equal(dirs[2], "hanzi-meaning");
});

test("un distractor no comparte acepción con la respuesta (爱 y 喜欢 comparten «gustar»)", () => {
  for (let seed = 0; seed < 80; seed++) {
    const qs = buildQuestions(pool, seededRng(seed));
    const love = qs.find((q) => q.card.id === "d");
    const like = qs.find((q) => q.card.id === "e");
    assert.ok(love && !love.options.some((o) => o.id === "e"));
    assert.ok(like && !like.options.some((o) => o.id === "d"));
  }
});

test("una palabra sin significado o sin distractores posibles se omite", () => {
  assert.deepEqual(buildQuestions([c("a", "猫", ""), c("b", "狗", "perro")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("d", "爱", "amar; gustar"), c("e", "喜欢", "gustar")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("a", "猫", "gato")], seededRng(1)), []);
});

test("con pocas palabras hay menos opciones, no menos de dos", () => {
  const qs = buildQuestions([c("a", "猫", "gato"), c("b", "狗", "perro"), c("g", "八", "ocho")], seededRng(1));
  assert.equal(qs.length, 3);
  assert.ok(qs.every((q) => q.options.length === 3));
});

test("hanzi repetidos cuentan una vez", () => {
  const qs = buildQuestions([c("a", "猫", "gato"), c("a2", "猫", "minino"), c("b", "狗", "perro")], seededRng(1));
  assert.equal(qs.length, 2);
});

test("el artículo y los signos no hacen distinta una acepción; «el más» y «un poco» sí", () => {
  assert.ok(overlaps("mes; luna", "la luna"));
  assert.ok(overlaps("día (en una fecha); sol", "el sol"));
  assert.ok(overlaps("medio; mitad", "la mitad"));
  assert.ok(overlaps("cómo; por qué", "¿por qué?; ¿por qué razón?"));
  assert.ok(overlaps("clase (grupo); turno", "clase (grupo de estudiantes); grado"));
  assert.ok(!overlaps("entrar (hacia quien habla)", "entrar (alejándose de quien habla)"));
  assert.ok(!overlaps("más; aún más", "el más; la más"));
  assert.ok(!overlaps("pocos; poco", "un poco; un poquito"));
  assert.ok(!overlaps("el sol", "solo; solamente"));
});
