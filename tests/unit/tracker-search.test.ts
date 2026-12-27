import { test } from "node:test";
import assert from "node:assert/strict";
import { foldText, matchesQuery } from "../../src/lib/tracker-search.ts";

const bai = { hanzi: "百", pinyin: "bǎi", meaningEs: "cien; incontables", meaningEn: "hundred" };
const dianhua = { hanzi: "电话", pinyin: "diànhuà", meaningEs: "teléfono", meaningEn: "telephone" };
const lu = { hanzi: "绿", pinyin: "lǜ", meaningEs: "verde", meaningEn: "green" };

test("foldText quita tonos, tildes, espacios y mayúsculas", () => {
  assert.equal(foldText("Diàn huà"), "dianhua");
  assert.equal(foldText("Teléfono"), "telefono");
  assert.equal(foldText("lǜ"), "lu");
});

test("busca por pinyin sin tonos ni espacios", () => {
  assert.ok(matchesQuery(bai, "bai"));
  assert.ok(matchesQuery(dianhua, "dianhua"));
  assert.ok(matchesQuery(dianhua, "dian hua"));
  assert.ok(matchesQuery(lu, "lu"));
});

test("busca por hanzi y por significado en español o inglés", () => {
  assert.ok(matchesQuery(dianhua, "电"));
  assert.ok(matchesQuery(dianhua, "telefono"));
  assert.ok(matchesQuery(bai, "hundred"));
  assert.ok(!matchesQuery(bai, "teléfono"));
});

test("vacío o solo espacios: todas", () => {
  assert.ok(matchesQuery(bai, ""));
  assert.ok(matchesQuery(bai, "   "));
});

test("en el significado cuenta el comienzo de una palabra, no el medio", () => {
  const xuesheng = { hanzi: "学生", pinyin: "xuéshēng", meaningEs: "estudiante", meaningEn: "student" };
  assert.ok(!matchesQuery(xuesheng, "dian"));
  assert.ok(matchesQuery(xuesheng, "estud"));
  assert.ok(matchesQuery(dianhua, "tele"));
  assert.ok(matchesQuery(bai, "incontables"));
});
