import assert from "node:assert/strict";
import { test } from "node:test";
import level1 from "../../contenido/hsk3-level1.json" with { type: "json" };
import level2 from "../../contenido/hsk3-level2.json" with { type: "json" };
import level3 from "../../contenido/hsk3-level3.json" with { type: "json" };
import meanings1 from "../../contenido/significados-hsk1-sin-curar.json" with { type: "json" };
import meanings2 from "../../contenido/significados-hsk2-sin-curar.json" with { type: "json" };
import meanings3 from "../../contenido/significados-hsk3-sin-curar.json" with { type: "json" };
import { overlaps } from "../../src/lib/choose.ts";
import { sound } from "../../src/lib/listening.ts";
import { seededRng } from "../../src/lib/pairing.ts";
import {
  buildBank, nextStep, OPTION_COUNT, PLACEMENT_LEVELS, ROUND_SIZE, summarize, verdictText, wordsFromLists,
  type PlacementAnswer, type PlacementBank, type PlacementLevel, type PlacementStep,
} from "../../src/lib/placement.ts";

const words = [
  ...wordsFromLists(1, level1.words, meanings1.meanings),
  ...wordsFromLists(2, level2.words, meanings2.meanings),
  ...wordsFromLists(3, level3.words, meanings3.meanings),
];

/** Juega la prueba entera: `hit(level, round, index)` decide si acierta cada pregunta. */
function play(bank: PlacementBank, hit: (level: PlacementLevel, round: 1 | 2, index: number) => boolean) {
  const answers: PlacementAnswer[] = [];
  let step: PlacementStep = nextStep(answers);
  for (let guard = 0; step.kind === "ask" && guard < 100; guard++) {
    const q = bank[step.level][step.round - 1][step.index];
    const ok = hit(step.level, step.round, step.index);
    answers.push({ id: q.id, level: q.level, round: q.round, skill: q.skill, hit: ok, chosen: ok ? q.answer : null });
    step = nextStep(answers);
  }
  return { answers, step };
}

test("las 1000 palabras de HSK 1–3 tienen significado", () => {
  assert.deepEqual(PLACEMENT_LEVELS.map((l) => words.filter((w) => w.level === l).length), [300, 200, 500]);
});

test("el banco trae dos rondas de 6 por nivel, sin repetir palabra, con 4 opciones válidas", () => {
  for (const seed of [1, 2, 3, 42, 999]) {
    const bank = buildBank(words, seededRng(seed));
    const all = PLACEMENT_LEVELS.flatMap((l) => bank[l].flat());
    assert.equal(all.length, 36);
    assert.equal(new Set(all.map((q) => q.word.hanzi)).size, 36, "una palabra no sale dos veces");
    assert.equal(new Set(all.map((q) => q.id)).size, 36);
    for (const q of all) {
      assert.equal(q.options.length, OPTION_COUNT);
      assert.equal(new Set(q.options).size, OPTION_COUNT, "opciones distintas");
      assert.ok(q.options.includes(q.answer));
      if (q.skill === "lee") {
        assert.equal(q.answer, q.word.meaning);
        for (const o of q.options) if (o !== q.answer) assert.ok(!overlaps(o, q.answer), `«${o}» se cruza con «${q.answer}»`);
      } else {
        assert.equal(q.answer, q.word.hanzi);
        const others = q.options.filter((o) => o !== q.answer);
        const byHanzi = new Map(words.filter((w) => w.level === q.level).map((w) => [w.hanzi, w.pinyin]));
        for (const o of others) assert.notEqual(sound(byHanzi.get(o)!), sound(q.word.pinyin), `${o} suena como ${q.word.hanzi}`);
      }
    }
    for (const l of PLACEMENT_LEVELS) for (const round of bank[l]) assert.deepEqual(round.map((q) => q.skill), ["lee", "lee", "oye", "lee", "oye", "lee"]);
  }
});

test("todo bien: sube saltando las segundas rondas y empieza en HSK 3", () => {
  const bank = buildBank(words, seededRng(7));
  const { answers, step } = play(bank, () => true);
  assert.deepEqual(step, { kind: "done", start: 3, passed: 3 });
  // 5 aciertos ya deciden cada primera ronda.
  assert.equal(answers.length, 15);
  assert.ok(answers.every((a) => a.round === 1));
});

test("todo «No lo sé»: para en HSK 1 en cuanto ya no puede llegar a 2 aciertos", () => {
  const bank = buildBank(words, seededRng(7));
  const { answers, step } = play(bank, () => false);
  assert.deepEqual(step, { kind: "done", start: 1, passed: 0 });
  assert.equal(answers.length, ROUND_SIZE - 1);
});

test("HSK 1 bien, HSK 2 a medias: juega la segunda ronda y se queda en HSK 2", () => {
  const bank = buildBank(words, seededRng(7));
  // HSK 2: 3 de 6 y luego 4 de 6 = 7 de 12, menos de 9.
  const { answers, step } = play(bank, (level, round, i) => level === 1 || (level === 2 && (round === 1 ? i < 3 : i < 4)));
  assert.deepEqual(step, { kind: "done", start: 2, passed: 1 });
  assert.ok(answers.some((a) => a.level === 2 && a.round === 2));
  assert.ok(!answers.some((a) => a.level === 3));
});

test("la segunda ronda corta en cuanto llega a 9 o ya no puede", () => {
  const bank = buildBank(words, seededRng(7));
  // HSK 1: 4 de 6, luego todo bien: con 5 más llega a 9 y sube sin la sexta.
  const up = play(bank, (level, round, i) => (level === 1 ? (round === 1 ? i < 4 : true) : false));
  assert.equal(up.answers.filter((a) => a.level === 1 && a.round === 2).length, 5);
  assert.equal(up.step.kind === "done" && up.step.passed, 1);
  // HSK 1: 3 de 6, luego un fallo: 3 + 5 que quedan ya no llega a 9.
  const down = play(bank, (level, round, i) => level === 1 && round === 1 && i < 3);
  assert.equal(down.answers.filter((a) => a.round === 2).length, 1);
  assert.deepEqual(down.step, { kind: "done", start: 1, passed: 0 });
  // Con 2 de 6 ni se juega la segunda: aunque acierte las 6, no llega a 9.
  const two = play(bank, (level, round, i) => level === 1 && round === 1 && i < 2);
  assert.equal(two.answers.length, ROUND_SIZE);
  assert.deepEqual(down.step, { kind: "done", start: 1, passed: 0 });
});

test("el resumen cuenta por nivel y habilidad, y guarda lo fallado con lo elegido", () => {
  const bank = buildBank(words, seededRng(11));
  // Falla todo lo de escuchar.
  const { answers } = play(bank, (level, round, i) => bank[level][round - 1][i].skill === "lee");
  const s = summarize(answers, bank);
  assert.equal(s.asked, answers.length);
  assert.equal(s.skills.oye.hits, 0);
  assert.ok(s.skills.lee.hits > 0);
  assert.equal(s.listensWorse, true);
  assert.equal(s.missed.length, answers.filter((a) => !a.hit).length);
  assert.ok(s.missed.every((m) => m.question.skill === "oye" && m.chosen === null));
  assert.equal(s.levels.reduce((n, l) => n + l.total, 0), answers.length);
  // Una respuesta inventada no cuenta.
  assert.equal(summarize([...answers, { id: "x", level: 1, round: 1, skill: "lee", hit: true, chosen: "x" }], bank).asked, answers.length);
});

test("la frase del resultado", () => {
  assert.match(verdictText({ start: 1, passed: 0 }), /principio/);
  assert.equal(verdictText({ start: 2, passed: 1 }), "HSK 1 lo tienes. Sigue HSK 2.");
  assert.match(verdictText({ start: 3, passed: 3 }), /hasta HSK 3/);
});
