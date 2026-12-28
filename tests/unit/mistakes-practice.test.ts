// npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PastAnswer } from "../../src/lib/answer-memory.ts";
import { openMisses, planMistakes, planSenses, rivalQuestion, type MistakeCard } from "../../src/lib/mistakes-practice.ts";

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const at = (day: number, hour = 15) => `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;
const past = (over: Partial<PastAnswer>): PastAnswer => ({ exercise: "elegir", senseId: id(1), item: null, hit: false, kind: "word", chosenSense: id(2), chosen: null, expected: null, at: at(20), ...over });
const hit = (over: Partial<PastAnswer>) => past({ hit: true, kind: null, chosenSense: null, ...over });
const rng = () => 0.42;

// 买 y 卖 confundidas tres veces en dos días: «te cuesta».
const pairStruggle = [past({ at: at(20) }), past({ at: at(21) }), past({ senseId: id(2), chosenSense: id(1), at: at(22) })];

test("un par que cuesta da dos preguntas, una por palabra, con la otra como rival", () => {
  const steps = planMistakes(pairStruggle);
  const pair = steps.filter((s) => s.kind === "choose");
  assert.equal(pair.length, 2);
  assert.deepEqual(pair.map((s) => (s.kind === "choose" ? [s.senseId, s.rival] : [])).sort(), [[id(1), id(2)], [id(2), id(1)]]);
});

test("si se confundieron al oír, se practican oyendo", () => {
  const steps = planMistakes(pairStruggle.map((a) => ({ ...a, exercise: "escuchar" as const, kind: "tone" as const })));
  assert.ok(steps.every((s) => s.kind === "listen"));
});

test("las dos preguntas de un par no salen seguidas si hay otra cosa entre medio", () => {
  const steps = planMistakes([...pairStruggle, past({ senseId: id(5), chosenSense: null, at: at(23) })]);
  const pos = steps.flatMap((s, i) => (s.kind === "choose" && s.rival ? [i] : []));
  assert.equal(pos.length, 2);
  assert.ok(pos[1] - pos[0] > 1);
});

test("lo que falló y luego acertó en el mismo ejercicio no entra como fallo suelto", () => {
  const answers = [past({ senseId: id(7), chosenSense: null, at: at(20) }), hit({ senseId: id(7), at: at(21) })];
  assert.equal(openMisses(answers).length, 0);
  assert.equal(planMistakes(answers).length, 0);
});

test("sin errores no hay tanda; nunca pasa de diez preguntas", () => {
  assert.equal(planMistakes([hit({})]).length, 0);
  const many = Array.from({ length: 30 }, (_, i) => past({ senseId: id(100 + i), chosenSense: null, at: at(1 + (i % 20)) }));
  assert.equal(planMistakes(many).length, 10);
});

test("tonos y gramática van a su ejercicio", () => {
  const tone = past({ exercise: "tonos", senseId: id(8), chosenSense: null, kind: "tone", chosen: "2-4", expected: "3-4" });
  const gram = past({ exercise: "gramatica", senseId: null, item: "xiang-yao-1", chosenSense: null, kind: "missing_piece" });
  const steps = planMistakes([tone, gram]);
  assert.deepEqual(steps.map((s) => s.kind).sort(), ["grammar", "tones"]);
  const g = steps.find((s) => s.kind === "grammar");
  assert.equal(g?.kind === "grammar" && g.point, "xiang-yao");
  assert.deepEqual(planSenses(steps), [id(8)]);
});

const card = (n: number, hanzi: string, pinyin: string, meaning: string): MistakeCard => ({ id: id(n), hanzi, pinyin, meaning });
const buy = card(1, "买", "mǎi", "comprar");
const sell = card(2, "卖", "mài", "vender");
const pool = [buy, sell, card(3, "书", "shū", "libro"), card(4, "水", "shuǐ", "agua"), card(5, "购买", "gòumǎi", "comprar, adquirir")];

test("el rival siempre está entre las opciones, aunque al oír suene casi igual", () => {
  for (const byEar of [false, true]) {
    const q = rivalQuestion(buy, sell, pool, byEar, rng);
    assert.ok(q);
    assert.ok(q.options.some((o) => o.id === sell.id));
    assert.ok(q.options.some((o) => o.id === buy.id));
    assert.equal(q.options.length, 3);
  }
});

test("el relleno no repite significado con la respuesta", () => {
  for (let i = 0; i < 20; i++) {
    const q = rivalQuestion(buy, undefined, pool, false, Math.random);
    assert.ok(q && !q.options.some((o) => o.hanzi === "购买"));
  }
});

test("un rival que significa lo mismo no entra: la otra opción también sería correcta", () => {
  const they = card(10, "他们", "tāmen", "ellos; los");
  const theyIt = card(11, "它们", "tāmen", "ellos; los");
  const me = card(12, "我", "wǒ", "yo");
  const meToo = card(13, "俺", "ǎn", "yo");
  for (const byEar of [false, true]) {
    for (let i = 0; i < 20; i++) {
      const q = rivalQuestion(they, theyIt, [...pool, theyIt], byEar, Math.random);
      assert.ok(q && !q.options.some((o) => o.id === theyIt.id));
    }
    // Significados idénticos y cortos también cuentan como iguales.
    assert.ok(!rivalQuestion(me, meToo, pool, byEar, rng)?.options.some((o) => o.id === meToo.id));
  }
});

test("el relleno tampoco repite significado con el rival", () => {
  const sellToo = card(6, "出售", "chūshòu", "vender");
  for (let i = 0; i < 20; i++) {
    const q = rivalQuestion(buy, sell, [...pool, sellToo], false, Math.random);
    assert.ok(q && !q.options.some((o) => o.id === sellToo.id));
  }
});

test("sin rival ni relleno posible no hay pregunta", () => {
  assert.equal(rivalQuestion(buy, undefined, [buy], false, rng), null);
});

// ── «Corregir mi chino»: guarda una palabra de la tanda y el punto que dijo la IA ──
const corrected = (over: Partial<PastAnswer>) => past({ exercise: "corregir", kind: "order", chosenSense: null, ...over });

test("un fallo de «Corregir mi chino» entra por su punto de gramática, nunca como pregunta de la palabra", () => {
  assert.deepEqual(planMistakes([corrected({ item: "zai-lugar" })]), [{ kind: "grammar", point: "zai-lugar", reason: "grammar" }]);
});

test("sin punto, o con uno que Gramática no practica, la tanda lo salta aunque se repita", () => {
  assert.deepEqual(planMistakes([corrected({ item: null })]), []);
  assert.deepEqual(planMistakes([20, 21, 22].map((d) => corrected({ item: "bi", at: at(d) }))), []);
});

test("un fallo de «Corregir mi chino» se cierra acertando el punto en Gramática, y no al revés", () => {
  const miss = corrected({ item: "zai-lugar", at: at(20) });
  const right = (day: number) => hit({ exercise: "gramatica", senseId: null, item: "zai-lugar-2", at: at(day) });
  assert.equal(planMistakes([miss, right(21)]).length, 0);
  assert.equal(planMistakes([miss, right(19)]).length, 1);
  assert.equal(planMistakes([past({ exercise: "gramatica", senseId: null, item: "zai-lugar-1", at: at(20) }), hit({ exercise: "corregir", item: "zai-lugar", at: at(21) })]).length, 1);
});

test("un fallo de gramática de la clase entra una vez por su punto y se cierra acertando ese punto en Gramática", () => {
  const gram = (item: string, day: number) => ({ exercise: "gramatica" as const, senseId: null, item, chosenSense: null, at: at(day) });
  const misses = [past(gram("xiang-yao-ordena-1", 20)), past(gram("xiang-yao-al-reves-2", 20))];
  assert.deepEqual(planMistakes(misses), [{ kind: "grammar", point: "xiang-yao", reason: "grammar" }]);
  assert.equal(planMistakes([...misses, hit(gram("xiang-yao-2", 21))]).length, 0);
  assert.equal(planMistakes([...misses, hit(gram("dou-2", 21))]).length, 1);
});
