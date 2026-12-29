import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, checkOrder, cutWith, isCorrect, MAX_TILES, MIN_TILES } from "../../src/lib/order.ts";
import { ORDER_ADJUSTS, ORDER_NOTES } from "../../src/lib/order-adjusts.ts";

const card = (zh: string, pinyin: string) => ({ id: "a", hanzi: "x", pinyin: "x", meaning: "m", sentences: [{ zh, pinyin, es: "e" }] });

test("un corte revisado manda sobre el automático y reparte el pinyin", () => {
  const seg = cutWith("我只能给你十分钟。", "Wǒ zhǐ néng gěi nǐ shí fēnzhōng.", ["我", "只能", "给", "你", "十", "分钟"])!;
  assert.deepEqual(seg.tiles.map((t) => t.pinyin), ["wǒ", "zhǐnéng", "gěi", "nǐ", "shí", "fēnzhōng"]);
  assert.equal(seg.tail, "。");
  // Piezas que no forman la frase, o pinyin que no encaja: no sirve.
  assert.equal(cutWith("我只能给你十分钟。", "Wǒ zhǐ néng gěi nǐ shí fēnzhōng.", ["我", "只能", "给", "你"]), null);
  assert.equal(cutWith("我只能给你十分钟。", "Wǒ zhǐ néng.", ["我", "只能", "给", "你", "十", "分钟"]), null);
});

test("buildQuestions usa el corte y los otros órdenes de los ajustes", () => {
  const lex = new Set(["今天", "舒服", "不舒服"]);
  const adj = { "我今天不舒服。": { piezas: ["我", "今天", "不", "舒服"], otrosOrdenes: [["今天", "我", "不", "舒服"], ["我", "不", "今天"]] } };
  const [q] = buildQuestions([card("我今天不舒服。", "Wǒ jīntiān bù shūfu.")], lex, adj);
  assert.deepEqual(q.tiles.map((t) => t.zh), ["我", "今天", "不", "舒服"]);
  // El orden que no usa las mismas piezas se descarta.
  assert.deepEqual(q.others, [["今天", "我", "不", "舒服"]]);
  const [plain] = buildQuestions([card("我今天不舒服。", "Wǒ jīntiān bù shūfu.")], lex);
  assert.equal(plain.others, undefined);
});

test("otro orden válido cuenta como acierto y se marca contra el más cercano", () => {
  const [q] = buildQuestions([card("我今天不舒服。", "Wǒ jīntiān bù shūfu.")], new Set(["今天", "舒服"]), {
    "我今天不舒服。": { piezas: ["我", "今天", "不", "舒服"], otrosOrdenes: [["今天", "我", "不", "舒服"]] },
  });
  const put = (...zh: string[]) => zh.map((z) => q.tiles.find((t) => t.zh === z)!);
  assert.equal(isCorrect(put("今天", "我", "不", "舒服"), q.tiles, q.others), true);
  assert.equal(isCorrect(put("今天", "我", "不", "舒服"), q.tiles), false);
  const r = checkOrder(put("今天", "我", "舒服", "不"), q.tiles, q.others);
  assert.deepEqual(r.answer.map((t) => t.zh), ["今天", "我", "不", "舒服"]);
  assert.equal(r.moved.size, 1);
  assert.equal(r.diagnosis?.kind, "moved");
});

test("los ajustes guardados son coherentes", () => {
  for (const [zh, a] of Object.entries(ORDER_ADJUSTS)) {
    const own = a.piezas ?? null;
    if (own) {
      assert.ok(own.length >= MIN_TILES && own.length <= MAX_TILES, zh);
      assert.equal(new Set(own).size, own.length, zh);
      assert.equal(own.join(""), [...zh].filter((c) => /\p{Script=Han}/u.test(c)).join(""), zh);
    }
    for (const o of a.otrosOrdenes ?? []) {
      assert.equal(o.join("").length, [...zh].filter((c) => /\p{Script=Han}/u.test(c)).length, zh);
      if (own) assert.deepEqual([...o].sort(), [...own].sort(), zh);
    }
  }
});

test("las notas del porqué son cortas y sus claves son piezas", () => {
  for (const [key, note] of Object.entries(ORDER_NOTES)) {
    const own = key.split(" ");
    assert.ok(own.length >= MIN_TILES && own.length <= MAX_TILES, key);
    assert.ok(note.length <= 100, `${key}: ${note.length}`);
  }
});
