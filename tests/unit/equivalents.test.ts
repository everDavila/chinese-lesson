import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { markOf } from "../../src/lib/equivalents.ts";
import { findTranslation } from "../../src/lib/sentence-highlight.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../contenido/${name}`, import.meta.url), "utf8"));

test("lo marcado a mano aparece, entero, en la traducción de su frase", () => {
  let seen = 0;
  for (const level of [1, 2, 3]) {
    const words = new Map<number, string>(read(`hsk3-level${level}.json`).words.map((w: { sourceOrder: number; hanzi: string }) => [w.sourceOrder, w.hanzi]));
    for (const e of read(`ejemplos-hsk${level}-curados-codex.json`).examples) {
      for (const s of e.sentences) {
        const mark = markOf(words.get(e.sourceOrder) ?? "", s.zh);
        if (!mark?.es) continue;
        seen++;
        const span = findTranslation({ es: s.es, mark }, "");
        assert.ok(span && s.es.slice(span.start, span.end) === mark.es, `${s.zh} «${s.es}»: no está «${mark.es}»`);
      }
    }
  }
  assert.ok(seen > 600, `solo ${seen}`);
});

test("sin marca decide la regla; «» es no pintar", () => {
  assert.equal(markOf("为", "no existe"), undefined);
  assert.deepEqual(markOf("为", "我为你高兴。"), { es: "por" });
  assert.equal(markOf("封", "你有一封信。")?.es, "");
});
