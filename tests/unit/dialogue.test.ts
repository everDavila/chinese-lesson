import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateDialogues } from "../../scripts/dialogos-validar.mjs";
import { earSummary, score, type Dialogue } from "../../src/lib/dialogue.ts";

const load = () => JSON.parse(readFileSync("contenido/dialogos/muestra.json", "utf8")) as { dialogues: Dialogue[] };

test("los diálogos de muestra pasan el validador y hay cuatro por nivel", () => {
  const data = load();
  assert.deepEqual(validateDialogues(data).errors, []);
  for (const level of [1, 2, 3]) assert.equal(data.dialogues.filter((d) => d.level === level).length, 4);
});

test("cada respuesta falsa comparte algún carácter con lo que se oyó, salvo que falle por la situación", () => {
  // Si no comparten nada, se descartan sin entender. Las excepciones son fallos de situación, escritos a propósito.
  const allowed = new Set(["h2-tarde:1", "h2-rebaja:0", "h3-comer:1"]);
  for (const d of load().dialogues) {
    const heard = new Set(d.ask.pieces.filter((_, i) => d.ask.pinyin[i]).join("").replace(/[你我他她了的吗]/g, ""));
    d.options.forEach((o, i) => {
      if (i === d.answer || allowed.has(`${d.id}:${i}`)) return;
      assert.ok([...o.line.pieces.join("")].some((c) => heard.has(c)), `${d.id}: ${o.line.pieces.join("")}`);
    });
  }
});

test("el validador atrapa una palabra de más nivel, un porqué vacío y respuestas siempre en el mismo sitio", () => {
  const data = load();
  data.dialogues[0].ask.pieces[0] = "周末";
  data.dialogues[1].options[1].why = "";
  for (const d of data.dialogues) if (d.level === 3) d.answer = 0;
  const errors = validateDialogues(data).errors.join("\n");
  assert.match(errors, /周末 es de HSK 3/);
  assert.match(errors, /h1-te: falta un porqué/);
  assert.match(errors, /HSK 3: las respuestas correctas no están repartidas/);
});

test("lo acertado leyendo la pregunta cuenta como acierto, pero no como oído", () => {
  const four = load().dialogues.slice(0, 4);
  const answers = four.map((d) => d.answer);
  answers[3] = (answers[3] + 1) % 3;
  assert.deepEqual(score(four, answers, new Set([0, 3])), { right: 3, byEar: 2 });
  assert.equal(earSummary(2, true), "Entendiste 2 solo de oído. Usaste el pinyin.");
  assert.equal(earSummary(0, false), "Ninguna fue solo de oído.");
});
