import { test } from "node:test";
import assert from "node:assert/strict";
import { buildItems, buildTraceSession, parseGap, traceOutcome, TRACE_ITEMS } from "../../src/lib/grammar-trace.ts";

test("parseGap separa antes, pieza y después", () => {
  assert.deepEqual(parseGap("我昨天[没]去学校。"), { before: "我昨天", gap: "没", after: "去学校。" });
  assert.deepEqual(parseGap("[请]坐。"), { before: "", gap: "请", after: "坐。" });
  assert.equal(parseGap("我没去"), null);
  assert.equal(parseGap("[我][没]"), null);
});

test("el material del piloto está bien escrito: 24 frases, hueco en hanzi y en pinyin", () => {
  assert.equal(TRACE_ITEMS.length, 24);
  for (const it of TRACE_ITEMS) {
    assert.ok(it.chars.length >= 1 && it.chars.length <= 2, it.id);
    assert.ok(it.pinyin.gap.length > 0, it.id);
    // La frase completa no debe tener corchetes sueltos.
    assert.ok(!/[[\]]/.test(it.zh.before + it.zh.after), it.id);
  }
  assert.equal(new Set(TRACE_ITEMS.map((it) => it.id)).size, 24);
});

test("buildItems rechaza un hueco que no es hanzi o un punto que no existe", () => {
  const ok = { id: "x", point: "p", zh: "我[没]来。", pinyin: "wǒ [méi] lái.", es: "", hint: "", why: "" };
  const titles = new Map([["p", "Punto"]]);
  assert.equal(buildItems([ok], titles)[0].chars.join(""), "没");
  assert.throws(() => buildItems([{ ...ok, zh: "我[mei]来。" }], titles));
  assert.throws(() => buildItems([{ ...ok, point: "otro" }], titles));
});

test("traceOutcome: mostrar pesa más que fallar", () => {
  assert.equal(traceOutcome(0, false), "clean");
  assert.equal(traceOutcome(2, false), "helped");
  assert.equal(traceOutcome(0, true), "shown");
});

test("buildTraceSession respeta n y evita dos seguidas del mismo punto", () => {
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const s = buildTraceSession(10, rng);
  assert.equal(s.length, 10);
  for (let i = 1; i < s.length; i++) assert.notEqual(s[i].point.id, s[i - 1].point.id);
  assert.equal(buildTraceSession(99, rng).length, 24);
});
