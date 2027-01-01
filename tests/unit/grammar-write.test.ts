// npm run test:unit
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { grammarAiMessages } from "../../src/lib/grammar-ai.ts";
import { checkSentence, normalize, type GrammarPrompt } from "../../src/lib/grammar-check.ts";
import { GRAMMAR_TOTAL } from "../../src/lib/grammar-practice.ts";
import { WRITE_LEVELS, writeItemsById, writeItemsOf } from "../../src/lib/grammar-write.ts";

type Source = { points: { id: string; title: string; explanation: string; items: { id: string; es: string; end: string; answers?: string[][] }[] }[] };
const read = (n: number): Source => JSON.parse(readFileSync(new URL(`../../contenido/gramatica/hsk-${n}.json`, import.meta.url), "utf8"));

test("una frase por cada punto de HSK 2 y 3; Practicar sigue con las 24 de HSK 1", () => {
  assert.deepEqual(WRITE_LEVELS.map((l) => writeItemsOf(l).length), [24, 24, 30]);
  assert.equal(GRAMMAR_TOTAL, 24);
  assert.equal(writeItemsById().size, 78, "ids únicos entre niveles");
});

test("la consigna y las respuestas son las del ejercicio de origen", () => {
  for (const level of [2, 3] as const) {
    const source = read(level).points;
    assert.deepEqual(writeItemsOf(level).map((i) => i.point.id), source.map((p) => `h${level}-${p.id}`));
    for (const { point, prompt } of writeItemsOf(level)) {
      const origin = source.find((p) => `h${level}-${p.id}` === point.id)!;
      const item = origin.items.find((i) => i.id === (prompt as GrammarPrompt & { from: string }).from);
      assert.ok(item?.answers, prompt.id);
      assert.equal(point.title, origin.title);
      assert.equal(point.explanation, origin.explanation);
      assert.equal(prompt.es, item.es);
      assert.deepEqual(prompt.answers, item.answers.map((a) => a.join("") + item.end));
      assert.equal(prompt.pinyin?.length, prompt.answers.length);
    }
  }
});

test("cada respuesta lleva la pista y sus piezas, y no cae en un error típico", () => {
  for (const { prompt } of [...writeItemsOf(2), ...writeItemsOf(3)]) {
    for (const answer of prompt.answers) {
      assert.deepEqual(checkSentence(answer, { ...prompt, answers: [] }), { kind: "pattern" }, `${prompt.id}: ${answer}`);
      for (const piece of prompt.hint.match(/\p{Script=Han}+/gu)!) assert.ok(normalize(answer).includes(piece), `${prompt.id}: ${piece}`);
    }
    for (const a of prompt.avoid ?? []) assert.equal(a.text, normalize(a.text), `${prompt.id}: se compara sin puntuación`);
  }
});

test("la IA sabe de qué nivel es la consigna", () => {
  for (const level of WRITE_LEVELS) {
    const [system] = grammarAiMessages(writeItemsOf(level)[0], "我", false);
    assert.match(system.content, new RegExp(`nivel HSK ${level},`));
  }
});
