import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validate } from "../../scripts/lecturas-validar.mjs";
import { addLookup, countRight, helpSummary, lineText, soundsAlone, unbreakable, wordAt, type Reading } from "../../src/lib/reading.ts";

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

test("la oración suena entera y un carácter que suelto se lee distinto no suena", () => {
  assert.equal(lineText(load().texts[0].lines[0]), "今天是星期六，我不上班。");
  assert.equal(soundsAlone("只"), false);
  assert.equal(soundsAlone("只是"), true);
  assert.equal(soundsAlone("猫"), true);
});

test("el resumen cuenta aciertos y dice la ayuda usada", () => {
  const { questions } = load().texts[0];
  assert.equal(countRight(questions, questions.map((q) => q.answer)), 3);
  assert.equal(countRight(questions, questions.map((q) => (q.answer + 1) % 3)), 0);
  const none = { words: 0, translated: 0, pinyin: false, heard: 0 };
  assert.equal(helpSummary(none), "Leíste sin ayuda.");
  assert.equal(helpSummary({ ...none, words: 1 }), "Miraste 1 palabra.");
  assert.equal(helpSummary({ ...none, pinyin: true, heard: 1 }), "Leíste con pinyin y escuchaste 1 oración.");
  assert.equal(helpSummary({ words: 3, translated: 2, pinyin: true, heard: 4 }), "Leíste con pinyin, miraste 3 palabras, escuchaste 4 oraciones y tradujiste 2 preguntas.");
});
