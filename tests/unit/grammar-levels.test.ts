import { test } from "node:test";
import assert from "node:assert/strict";
import { seededRng } from "../../src/lib/pairing.ts";
import { LADDER, buildSession, checkBanco, checkOrdena, eligeOptions, errorSentence, pinyinOf, pointsOf, questionsOf, sentenceOf, trapsOf, type BancoItem, type EligeItem, type ErrorItem, type OrdenaItem } from "../../src/lib/grammar-levels.ts";

test("HSK 1: 12 puntos y ejercicios de los tres tipos, sin Traza", () => {
  assert.equal(pointsOf(1).length, 12);
  const qs = questionsOf(1);
  assert.ok(qs.length >= 100);
  assert.deepEqual(new Set(qs.map((q) => q.item.type)), new Set(["ordena", "elige", "al-reves"]));
  assert.ok(questionsOf(1, { point: "mei" }).every((q) => q.point.id === "mei"));
  // Todo está en borrador: para el alumno, nada todavía.
  assert.equal(questionsOf(1, { reviewedOnly: true }).length, 0);
});

test("buildSession: tamaño pedido y sin el mismo punto dos veces seguidas", () => {
  for (let seed = 1; seed < 20; seed++) {
    const s = buildSession(questionsOf(1), 10, seededRng(seed));
    assert.equal(s.length, 10);
    for (let i = 1; i < s.length; i++) assert.notEqual(s[i].point.id, s[i - 1].point.id);
  }
  const one = buildSession(questionsOf(1, { point: "dou" }), 99, seededRng(3));
  assert.equal(one.length, questionsOf(1, { point: "dou" }).length);
});

test("checkOrdena acepta cualquier orden válido y elige el más parecido para «Era así»", () => {
  const answers = [["我", "昨天", "没", "去"], ["昨天", "我", "没", "去"]];
  assert.equal(checkOrdena(["昨天", "我", "没", "去"], answers).ok, true);
  const bad = checkOrdena(["昨天", "我", "去", "没"], answers);
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.answer, ["昨天", "我", "没", "去"]);
  assert.deepEqual(bad.fits, [true, true, false, false]);
});

test("eligeOptions: la buena y la mala, una sola correcta", () => {
  const item = questionsOf(1).find((q) => q.item.type === "elige")!.item as EligeItem;
  const opts = eligeOptions(item, seededRng(5));
  assert.equal(opts.length, 2);
  assert.equal(opts.filter((o) => o.ok).length, 1);
  assert.equal(opts.find((o) => o.ok)!.piece, item.pieces[item.gap]);
});

test("frase y pinyin: signo final y coma pegada", () => {
  const item = { pieces: ["对不起", "，", "请", "坐"], end: "。" } as unknown as EligeItem;
  assert.equal(sentenceOf(item), "对不起，请坐。");
  assert.equal(pinyinOf(["duìbuqǐ", ",", "qǐng", "zuò"]), "duìbuqǐ, qǐng zuò");
});

test("HSK 2 y 3: cada nivel con sus tipos, y la escalera de trampas", () => {
  const types = (l: 2 | 3) => new Set(questionsOf(l).map((q) => q.item.type));
  assert.deepEqual(types(2), new Set(["ordena", "elige", "al-reves", "error", "transforma"]));
  assert.deepEqual(types(3), new Set(["ordena", "elige", "al-reves", "error", "transforma", "banco"]));
  assert.ok(questionsOf(3).every((q) => q.level === 3));
  for (const q of questionsOf(1)) if (q.item.type === "ordena") assert.equal(trapsOf(q.item).length, 0);
  for (const q of questionsOf(2)) if (q.item.type === "ordena" || q.item.type === "transforma") assert.equal(trapsOf(q.item).length, 1, q.item.id);
  for (const q of questionsOf(3)) if (q.item.type === "ordena" || q.item.type === "transforma") assert.ok([2, 3].includes(trapsOf(q.item).length), q.item.id);
  assert.equal(LADDER[3].pinyin, false);
  assert.equal(LADDER[3].rule, false);
});

test("checkOrdena con trampas: la trampa no va, y se explica cuál sobró o qué faltó", () => {
  const traps = [{ piece: "了", pinyin: "le", why: "con 没 no va 了" }];
  const answers = [["我", "没", "去", "过"]];
  assert.equal(checkOrdena(["我", "没", "去", "过"], answers, traps).ok, true);
  const trap = checkOrdena(["我", "没", "去", "了"], answers, traps);
  assert.equal(trap.ok, false);
  assert.deepEqual(trap.usedTraps.map((t) => t.piece), ["了"]);
  const short = checkOrdena(["我", "没", "去"], answers, traps);
  assert.equal(short.ok, false);
  assert.deepEqual(short.missing, ["过"]);
  assert.deepEqual(short.usedTraps, []);
});

test("las respuestas de Ordena y Transforma nunca usan una trampa", () => {
  for (const l of [2, 3] as const)
    for (const q of questionsOf(l))
      if (q.item.type === "ordena" || q.item.type === "transforma") {
        const item = q.item as OrdenaItem;
        for (const t of trapsOf(item)) assert.ok(item.answers.every((a) => !a.includes(t.piece)), item.id);
        for (const a of item.answers) assert.equal(checkOrdena(a, item.answers, trapsOf(item)).ok, true);
      }
});

test("Encuentra el error: swap cambia la pieza, extra la mete antes", () => {
  const base = { pieces: ["爷爷", "教", "过", "汉语"], pinyin: ["yéye", "jiāo", "guo", "Hànyǔ"] };
  const extra = errorSentence({ ...base, error: { kind: "extra", index: 2, piece: "了", pinyin: "le", why: "" } } as ErrorItem);
  assert.deepEqual(extra.pieces, ["爷爷", "教", "了", "过", "汉语"]);
  assert.equal(extra.wrongAt, 2);
  assert.equal(extra.pinyin[2], "le");
  const swap = errorSentence({ ...base, error: { kind: "swap", index: 2, piece: "了", pinyin: "le", why: "" } } as ErrorItem);
  assert.deepEqual(swap.pieces, ["爷爷", "教", "了", "汉语"]);
  // Con todo el contenido: la pieza mostrada en wrongAt es siempre la del error.
  for (const l of [2, 3] as const)
    for (const q of questionsOf(l))
      if (q.item.type === "error") {
        const s = errorSentence(q.item);
        assert.equal(s.pieces[s.wrongAt], q.item.error.piece, q.item.id);
        assert.notEqual(s.pieces.join(""), q.item.pieces.join(""), q.item.id);
      }
});

test("Banco: bien con las tres; mal explica la que sobra o dónde iba", () => {
  const item = questionsOf(3).find((q) => q.item.type === "banco")!.item as BancoItem;
  const answers = item.sentences.map((s) => s.pieces[s.gap]);
  assert.equal(checkBanco(item, answers).ok, true);
  const extra = item.bank.find((b) => b.why)!;
  const r = checkBanco(item, [extra.piece, answers[1], answers[2]]);
  assert.equal(r.ok, false);
  assert.equal(r.perGap[0].why, extra.why);
  const swapped = checkBanco(item, [answers[1], answers[0], answers[2]]);
  assert.match(swapped.perGap[0].why ?? "", /frase 2/);
  assert.equal(sentenceOf(item), item.sentences.map((s) => s.pieces.join("") + s.end).join(""));
  // Cada banco: 5 palabras, las 3 respuestas distintas y dentro.
  for (const q of questionsOf(3))
    if (q.item.type === "banco") {
      const a = q.item.sentences.map((s) => s.pieces[s.gap]);
      assert.equal(new Set(a).size, 3, q.item.id);
      assert.ok(a.every((p) => q.item.type === "banco" && q.item.bank.some((b) => b.piece === p)), q.item.id);
    }
});
