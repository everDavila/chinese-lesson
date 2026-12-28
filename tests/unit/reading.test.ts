import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validate } from "../../scripts/lecturas-validar.mjs";
import { addLookup, countRight, helpSummary, unbreakable, wordAt, type Reading } from "../../src/lib/reading.ts";

const load = () => JSON.parse(readFileSync("contenido/lecturas/muestra.json", "utf8")) as { texts: Reading[] };

test("los textos de muestra pasan el validador y hay uno por nivel", () => {
  const data = load();
  assert.deepEqual(validate(data).errors, []);
  assert.deepEqual(data.texts.map((t) => t.level), [1, 2, 3]);
});

test("el validador atrapa una palabra de más nivel, un pinyin ajeno y una palabra sin significado", () => {
  const data = load();
  const line = data.texts[0].lines[0];
  line.pieces[0] = "沙发";
  line.pinyin[1] = "shuō";
  line.glosses[2] = "";
  const errors = validate(data).errors.join("\n");
  assert.match(errors, /沙发 es de HSK 3/);
  assert.match(errors, /是: pinyin shuō/);
  assert.match(errors, /星期六 sin significado/);
});

test("los signos no se tocan y la misma palabra cuenta una sola vez", () => {
  const line = load().texts[0].lines[0];
  assert.equal(wordAt(line, line.pieces.indexOf("，")), null);
  const word = wordAt(line, 0);
  assert.ok(word);
  const once = addLookup([], word);
  assert.equal(addLookup(once, { ...word }).length, 1);
});

test("ningún signo de cierre puede empezar renglón, ni una comilla que abre terminarlo", () => {
  for (const { lines } of load().texts) {
    for (const line of lines) {
      const groups = unbreakable(line).map((g) => g.map((i) => line.pieces[i]).join(""));
      assert.equal(groups.join(""), line.pieces.join(""));
      for (const g of groups) assert.ok(!/^[，。？！：”]/.test(g) && !/“$/.test(g), g);
    }
  }
});

test("el resumen cuenta aciertos y dice la ayuda usada", () => {
  const { questions } = load().texts[0];
  assert.equal(countRight(questions, questions.map((q) => q.answer)), 3);
  assert.equal(countRight(questions, questions.map((q) => (q.answer + 1) % 3)), 0);
  assert.equal(helpSummary(0, 0), "Leíste sin ayuda.");
  assert.equal(helpSummary(1, 0), "Miraste 1 palabra.");
  assert.equal(helpSummary(3, 2), "Miraste 3 palabras y tradujiste 2 preguntas.");
});
