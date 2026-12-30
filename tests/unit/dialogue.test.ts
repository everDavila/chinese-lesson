import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { validateDialogues } from "../../scripts/dialogos-validar.mjs";
import { earSummary, linkMarks, score, whoSays, type Dialogue } from "../../src/lib/dialogue.ts";

const load = () => JSON.parse(readFileSync("contenido/dialogos/muestra.json", "utf8")) as { dialogues: Dialogue[] };

test("los diálogos de muestra pasan el validador y hay cuatro de dos turnos por nivel", () => {
  const data = load();
  assert.deepEqual(validateDialogues(data).errors, []);
  for (const level of [1, 2, 3]) assert.equal(data.dialogues.filter((d) => d.level === level).length, 4);
});

test("cada respuesta falsa comparte algún carácter con lo que se oyó, salvo que falle por la situación", () => {
  // Si no comparten nada, se descartan sin entender. Las excepciones fallan por quién lo diría o a qué respondería.
  const allowed = new Set(["h1-familia:2 她是我姐姐。", "h2-faltar:2 没关系，你休息吧。", "h3-comer:2 这个菜很好吃。"]);
  const missing: string[] = [];
  for (const d of load().dialogues) d.turns.forEach((t, n) => {
    const heard = new Set(t.ask.pieces.filter((_, i) => t.ask.pinyin[i]).join("").replace(/[你我他她了的吗]/g, ""));
    t.options.forEach((o, i) => {
      const text = o.line.pieces.join("");
      if (i !== t.answer && ![...text].some((c) => heard.has(c))) missing.push(`${d.id}:${n + 1} ${text}`);
    });
  });
  assert.deepEqual(missing.filter((m) => !allowed.has(m)), []);
});

test("el validador atrapa una palabra de más nivel, un porqué vacío, un turno de menos y respuestas siempre en el mismo sitio", () => {
  const data = load();
  data.dialogues[0].turns[0].ask.pieces[0] = "周末";
  data.dialogues[1].turns[1].options[1].why = "";
  data.dialogues[2].turns.pop();
  for (const d of data.dialogues) if (d.level === 3) for (const t of d.turns) t.answer = 0;
  const errors = validateDialogues(data).errors.join("\n");
  assert.match(errors, /周末 es de HSK 3/);
  assert.match(errors, /h1-te turno 2: falta un porqué/);
  assert.match(errors, /h1-familia: deben ser dos turnos/);
  assert.match(errors, /HSK 3: las respuestas correctas no están repartidas/);
});

test("la pista es la de su nivel: lugar y persona en HSK 1, solo la persona en HSK 2 y nada en HSK 3", () => {
  const data = load();
  const of = (level: number) => data.dialogues.find((d) => d.level === level)!;
  delete of(1).place;
  of(2).place = "En una tienda";
  of(3).speaker = "Un amigo";
  const { errors } = validateDialogues(data);
  assert.deepEqual(errors, ["h1-domingo: falta place en HSK 1", "h2-faltar: sobra place en HSK 2", "h3-celular: sobra speaker en HSK 3"]);
});

test("lo acertado con ayuda cuenta como acierto, pero no como oído", () => {
  const turns = load().dialogues.slice(0, 2).flatMap((d) => d.turns);
  const answers = turns.map((t) => t.answer);
  answers[3] = (answers[3] + 1) % 3;
  assert.deepEqual(score(turns, answers, new Set([0, 3])), { right: 3, byEar: 2 });
  assert.equal(earSummary(2), "Entendiste 2 solo de oído.");
  assert.equal(earSummary(0), "Ninguna fue solo de oído.");
});

test("lo que une la pregunta con la respuesta sale del porqué de la correcta", () => {
  const all = load().dialogues;
  const marked = (id: string, n: number) => {
    const t = all.find((d) => d.id === id)!.turns[n];
    const { ask, reply } = linkMarks(t);
    const text = (pieces: string[], at: ReadonlySet<number>) => pieces.filter((_, i) => at.has(i)).join("");
    return [text(t.ask.pieces, ask), text(t.options[t.answer].line.pieces, reply)];
  };
  assert.deepEqual(marked("h1-domingo", 0), ["做什么", "看书"]);
  assert.deepEqual(marked("h1-familia", 1), ["有吗", "没有"]);
  assert.deepEqual(marked("h1-te", 0), ["", "水"]);
  // Un porqué sin palabras de las frases no marca nada.
  assert.deepEqual(marked("h3-celular", 0), ["", ""]);
  const both = all.flatMap((d) => d.turns).filter((t) => { const m = linkMarks(t); return m.ask.size > 0 && m.reply.size > 0; });
  assert.ok(both.length >= 14, `solo ${both.length} de 24 se marcan en las dos frases`);
});

test("al margen dice quién habla", () => {
  assert.deepEqual([whoSays("Una clienta"), whoSays("Un amigo"), whoSays()], ["Ella", "Él", "Te dicen"]);
});
