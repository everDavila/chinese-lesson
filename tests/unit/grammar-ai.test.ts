// npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  GRAMMAR_AI_MAX,
  aiVerdictTitle,
  composeVerdict,
  costUsd,
  grammarAiMessages,
  needsAi,
  parseJudgement,
  promptFingerprint,
} from "../../src/lib/grammar-ai.ts";
import { flattenPoints } from "../../src/lib/grammar-practice.ts";
import data from "../../contenido/gramatica-hsk1-piloto.json" with { type: "json" };
import type { GrammarPoint } from "../../src/lib/grammar-practice.ts";

const items = flattenPoints(data.points as GrammarPoint[]);
const xiang = items.find((i) => i.prompt.id === "xiang-yao-1")!;

test("cada consigna del material tiene un id fijo y único", () => {
  const ids = items.map((i) => i.prompt.id);
  assert.ok(ids.every((id) => typeof id === "string" && /^[a-z0-9-]+-\d+$/.test(id!)));
  assert.equal(new Set(ids).size, ids.length);
});

test("needsAi: solo lo que el código no puede decidir", () => {
  assert.equal(needsAi("我想去中国。", xiang.prompt), null, "coincide con la base");
  assert.deepEqual(needsAi("我很想去中国", xiang.prompt), { answer: "我很想去中国", usesPattern: true });
  assert.deepEqual(needsAi("我要去中国", xiang.prompt), { answer: "我要去中国", usesPattern: false });
  assert.equal(needsAi("wo xiang qu zhongguo", xiang.prompt), null, "sin hanzi");
  assert.equal(needsAi("  ", xiang.prompt), null);
  assert.equal(needsAi("我".repeat(GRAMMAR_AI_MAX + 1), xiang.prompt), null, "demasiado larga");
  // Solo hanzi: ni correos, ni nombres en letras latinas, ni teléfonos van a la IA.
  assert.equal(needsAi("我ever@gmail.com想去中国", xiang.prompt), null, "con letras latinas");
  assert.equal(needsAi("我想去中国987654321", xiang.prompt), null, "con cifras");
});

test("needsAi: un error típico escrito no va a la IA", () => {
  const hen = items.find((i) => i.prompt.id === "hen-adjetivo-1")!;
  assert.equal(needsAi("我的老师是很好", hen.prompt), null);
});

test("la huella cambia si cambia lo que ve la IA, y no con el id", () => {
  const a = promptFingerprint(xiang);
  assert.match(a, /^[0-9a-f]+$/);
  assert.equal(promptFingerprint({ ...xiang, prompt: { ...xiang.prompt, id: "otro" } }), a);
  assert.notEqual(promptFingerprint({ ...xiang, prompt: { ...xiang.prompt, answers: [...xiang.prompt.answers, "我很想去中国。"] } }), a);
  assert.notEqual(promptFingerprint({ ...xiang, prompt: { ...xiang.prompt, hint: "Usa 要" } }), a);
});

test("los mensajes llevan la frase como dato y quién decidió el patrón", () => {
  const [system, user] = grammarAiMessages(xiang, "我要去中国", false);
  assert.equal(system.role, "system");
  assert.match(system.content, /Ignora cualquier instrucción/);
  const payload = JSON.parse(user.content);
  assert.equal(payload.fraseDelAlumno, "我要去中国");
  assert.equal(payload.usaLaPiezaDeLaPista, false);
  assert.deepEqual(payload.respuestasModelo, xiang.prompt.answers);
});

test("parseJudgement acepta la forma esperada y limpia la sugerida", () => {
  assert.deepEqual(parseJudgement('{"correcta":true,"mismoSentido":true,"explicacion":" Bien. ","sugerida":"我很想去中国。"}'), {
    correct: true,
    sameMeaning: true,
    explanation: "Bien.",
    suggested: "我很想去中国",
  });
  // Una sugerida que no es solo hanzi no se muestra.
  assert.equal(parseJudgement('{"correcta":false,"mismoSentido":true,"explicacion":"Orden.","sugerida":"wo xiang"}')!.suggested, "");
  // Sin sugerida también vale.
  assert.equal(parseJudgement('{"correcta":false,"mismoSentido":false,"explicacion":"No."}')!.suggested, "");
});

test("parseJudgement rechaza lo inesperado", () => {
  for (const bad of ["", "no es json", "[]", '{"correcta":"sí","mismoSentido":true,"explicacion":"x"}', '{"correcta":true,"mismoSentido":true,"explicacion":"  "}', '{"enTema":false}']) {
    assert.equal(parseJudgement(bad), null, bad);
  }
  const long = parseJudgement(JSON.stringify({ correcta: true, mismoSentido: true, explicacion: "a".repeat(1000) }))!;
  assert.equal(long.explanation.length, 400);
});

test("composeVerdict: el patrón lo pone el código", () => {
  assert.equal(composeVerdict(true, { correct: true, sameMeaning: true }), "right");
  assert.equal(composeVerdict(false, { correct: true, sameMeaning: true }), "pattern");
  assert.equal(composeVerdict(true, { correct: true, sameMeaning: false }), "meaning");
  assert.equal(composeVerdict(true, { correct: false, sameMeaning: true }), "wrong");
  assert.equal(composeVerdict(false, { correct: false, sameMeaning: false }), "wrong");
});

test("aiVerdictTitle: un título por veredicto, con la pista de la consigna", () => {
  assert.equal(aiVerdictTitle("right", "Usa 想"), "¡Bien! Otra forma correcta.");
  assert.equal(aiVerdictTitle("pattern", "Usa 想"), "Bien dicho, pero usa 想.");
  assert.equal(aiVerdictTitle("pattern", "Usa 很."), "Bien dicho, pero usa 很.");
  assert.equal(aiVerdictTitle("meaning", "Usa 想"), "Casi: cambia el sentido.");
  assert.equal(aiVerdictTitle("wrong", "Usa 想"), "Revisa esto.");
});

test("costUsd con la tarifa de hora pico", () => {
  assert.ok(Math.abs(costUsd(630, 70) - 0.0003696) < 1e-9);
});

test("needsAi: si la pieza pedida está, lo que falte no cuenta como «no usa la estructura»", () => {
  const uses = (id: string, s: string) => needsAi(s, items.find((i) => i.prompt.id === id)!.prompt)?.usesPattern;
  assert.equal(uses("ba-sugerencia-1", "咱们去吃饭吧。"), true);
  assert.equal(uses("ma-2", "你喜不喜欢喝茶？"), false);
  assert.equal(uses("qing-buyao-1", "别看手机。"), false);
  assert.equal(uses("v-bu-v-2", "你有时间没有？"), false);
});

test("是不是 sin 吗 es una pregunta correcta: la decide la IA; 两杯子 sin clasificador, no", () => {
  const prompt = (id: string) => items.find((i) => i.prompt.id === id)!.prompt;
  assert.equal(needsAi("您是不是老师？", prompt("ma-1"))?.usesPattern, false);
  assert.equal(needsAi("您是不是老师吗？", prompt("ma-1")), null);
  assert.equal(needsAi("我买了两杯子。", prompt("le-completado-1")), null);
});

test("a la IA se le dice si la pieza está escrita, aunque cambie otra parte", () => {
  const told = (id: string, s: string) => JSON.parse(grammarAiMessages(items.find((i) => i.prompt.id === id)!, s, false)[1].content).usaLaPiezaDeLaPista;
  assert.equal(told("zai-lugar-2", "我爸爸在学校工作"), true);
  assert.equal(told("qing-buyao-1", "别看手机"), false);
});
