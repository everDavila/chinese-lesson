import assert from "node:assert/strict";
import { test } from "node:test";
import { MAPPED_TITLES, fold } from "../../src/lib/collection-families.ts";
import { THEME_ART_FILES } from "../../src/lib/theme-art.ts";
import { ABSTRACT_GLYPHS, abstractGlyph } from "../../src/lib/theme-mark.ts";

test("un tema abstracto lleva su hanzi y uno con motivo no", () => {
  assert.equal(abstractGlyph("Verbos"), "动");
  assert.equal(abstractGlyph("palabras INTERROGATIVAS"), "问");
  assert.equal(abstractGlyph("Basico 3"), "三");
  assert.equal(abstractGlyph("Comidas"), undefined);
  assert.equal(abstractGlyph("Algo que no existe"), undefined);
});

test("los abstractos son títulos conocidos, cada uno con un hanzi propio y sin ilustración", () => {
  const known = new Set(MAPPED_TITLES.map(fold));
  const art = new Set(Object.keys(THEME_ART_FILES).map(fold));
  for (const [title, glyph] of Object.entries(ABSTRACT_GLYPHS)) {
    assert.ok(known.has(fold(title)), `«${title}» no es un tema conocido`);
    assert.ok(!art.has(fold(title)), `«${title}» es abstracto y no debería tener ilustración`);
    assert.match(glyph, /^\p{Script=Han}$/u, title);
  }
  assert.equal(new Set(Object.values(ABSTRACT_GLYPHS)).size, Object.keys(ABSTRACT_GLYPHS).length, "hanzi repetidos");
  assert.equal(Object.keys(ABSTRACT_GLYPHS).length, 12);
});
