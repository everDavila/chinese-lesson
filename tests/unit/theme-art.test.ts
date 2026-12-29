import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { fold, MAPPED_TITLES } from "../../src/lib/collection-families.ts";
import { ART_DIR, createThemeArt, THEME_ART_FILES } from "../../src/lib/theme-art.ts";

test("un tema con entrada devuelve su ruta; sin entrada, undefined (el respaldo de siempre)", () => {
  const art = createThemeArt({ Comidas: "comidas.webp" });
  assert.equal(art("Comidas"), `${ART_DIR}/comidas.webp`);
  assert.equal(art("Viajes"), undefined);
});

test("la búsqueda ignora tildes y mayúsculas, como las familias", () => {
  const art = createThemeArt({ "Lugar y dirección": "lugar-y-direccion.webp" });
  assert.equal(art("LUGAR Y DIRECCION"), `${ART_DIR}/lugar-y-direccion.webp`);
});

test("cada entrada real es un tema conocido (un título mal escrito o renombrado falla aquí)", () => {
  const known = new Set(MAPPED_TITLES.map(fold));
  for (const title of Object.keys(THEME_ART_FILES)) assert.ok(known.has(fold(title)), `«${title}» no es un tema de las familias`);
});

test("cada archivo existe en public/ y es WebP", () => {
  for (const [title, file] of Object.entries(THEME_ART_FILES)) {
    assert.match(file, /^[a-z0-9-]+\.webp$/, `«${title}»: nombre de archivo no válido`);
    assert.ok(existsSync(new URL(`../../public${ART_DIR}/${file}`, import.meta.url)), `«${title}»: falta public${ART_DIR}/${file}`);
  }
});

test("no hay dos títulos que apunten al mismo tema ni al mismo archivo", () => {
  const titles = Object.keys(THEME_ART_FILES).map(fold);
  assert.equal(new Set(titles).size, titles.length);
  const files = Object.values(THEME_ART_FILES);
  assert.equal(new Set(files).size, files.length);
});
