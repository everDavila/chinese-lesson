import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

// Los archivos que alimentan los ejemplos de la base (ver scripts/corregir-hsk2-3.mjs).
const dir = new URL("../../contenido/", import.meta.url);
const files = readdirSync(dir).filter((f) => /^(ejemplos-hsk\d-curados-codex|palabras-extra-.*|temas-frases-.*|frases-extra-.*)\.json$/.test(f));

function sentences(node: unknown, out: { zh: string; pinyin: string }[] = []) {
  if (Array.isArray(node)) node.forEach((n) => sentences(n, out));
  else if (node && typeof node === "object") {
    const { zh, pinyin } = node as Record<string, unknown>;
    if (typeof zh === "string" && typeof pinyin === "string") out.push({ zh, pinyin });
    Object.values(node).forEach((n) => sentences(n, out));
  }
  return out;
}

test("pinyin de las frases: apóstrofo recto, mayúscula tras punto y 儿 unida a su sílaba", () => {
  const all = files.flatMap((f) => sentences(JSON.parse(readFileSync(new URL(f, dir), "utf8"))));
  assert.ok(all.length > 2000, `solo ${all.length} frases`);
  const bad = all.filter(({ zh, pinyin }) => /[’‘]/.test(pinyin)
    || (!pinyin.includes("...") && /[.?!] \p{Ll}/u.test(pinyin))
    || (/[这那哪]儿/.test(zh) && /(zhè|nà|nǎ)ér/i.test(pinyin)));
  assert.deepEqual(bad, []);
});
