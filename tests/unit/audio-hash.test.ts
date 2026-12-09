import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { hashTexto, sha256Hex } from "../../src/lib/audio-hash.ts";

const MUESTRAS = ["", "a", "你好", "爱", "你好，我叫小明，我是学生。", "x".repeat(55), "x".repeat(56), "x".repeat(64), "汉".repeat(40), "妈，麻，马，骂"];

test("el SHA-256 del navegador coincide con node:crypto", () => {
  for (const t of MUESTRAS) assert.equal(sha256Hex(t), createHash("sha256").update(t, "utf8").digest("hex"), `texto «${t.slice(0, 12)}»`);
});

test("la clave son los 16 primeros hex y coincide con la del script generador", () => {
  assert.equal(hashTexto("爱"), "bafe3b2ee79f7c51"); // el audio ya generado en hanzi-dev
  assert.equal(hashTexto("爸爸"), "d45ce71dd359d0e7");
});
