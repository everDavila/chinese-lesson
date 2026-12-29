// node --experimental-strip-types --test tests/unit/  (npm run test:unit)
import assert from "node:assert/strict";
import { test } from "node:test";
import { collectionState, orderCollections, percent, studiedOf } from "../../src/lib/aprende-view.ts";

test("estudiadas suma dominadas y en progreso, sin pasarse del total", () => {
  assert.equal(studiedOf({ total: 10, mastered: 3, inProgress: 4 }), 7);
  assert.equal(studiedOf({ total: 10, mastered: 8, inProgress: 8 }), 10);
  assert.equal(studiedOf({ total: 10, mastered: 0, inProgress: 0 }), 0);
});

test("el porcentaje respeta el 0 y el 100 y no divide entre cero", () => {
  assert.equal(percent(0, 20), 0);
  assert.equal(percent(20, 20), 100);
  assert.equal(percent(5, 0), 0);
  assert.equal(percent(30, 20), 100);
});

test("estado de una colección", () => {
  assert.equal(collectionState({ total: 5, mastered: 0, inProgress: 0 }), "new");
  assert.equal(collectionState({ total: 5, mastered: 0, inProgress: 1 }), "started");
  assert.equal(collectionState({ total: 5, mastered: 5, inProgress: 0 }), "done");
});

test("orden: empezadas, nuevas, completas; por título dentro de cada grupo", () => {
  const t = (title: string, mastered: number, inProgress: number) => ({ title, words: 5, mastered, inProgress });
  const out = orderCollections([t("Z nueva", 0, 0), t("B hecha", 5, 0), t("A nueva", 0, 0), t("M empezada", 1, 1)]);
  assert.deepEqual(out.map((x) => x.title), ["M empezada", "A nueva", "Z nueva", "B hecha"]);
});

import { filterCollections, parseCollectionFilter, selectFeatured } from "../../src/lib/aprende-view.ts";
import { FAMILIES, MAPPED_TITLES, familyOf, fold } from "../../src/lib/collection-families.ts";

const c = (id: string, title: string, mastered = 0, inProgress = 0, lastAt: string | null = null) => ({ id, title, words: 10, mastered, inProgress, lastAt });
const order = FAMILIES.map((f) => f.id);

test("familias: título con acentos o mayúsculas distintos; lo desconocido va a «other»", () => {
  assert.equal(familyOf("Partículas y conectores"), "essential");
  assert.equal(familyOf("PARTICULAS Y CONECTORES"), "essential");
  assert.equal(familyOf("Básico 3"), "essential");
  assert.equal(familyOf("Una colección nueva"), "other");
});

test("familias: ningún título aparece en dos familias y son 41 menos Básico 3 asignado a mano", () => {
  assert.equal(new Set(MAPPED_TITLES.map(fold)).size, MAPPED_TITLES.length);
  assert.equal(MAPPED_TITLES.length, 41);
});

test("portada: empezadas primero (la más reciente antes), luego nuevas repartidas por familia", () => {
  const themes = [
    c("1", "Adjetivos"), c("2", "Adverbios"), c("3", "Comidas"), c("4", "Familia"), c("5", "Viajes"),
    c("6", "Animales"), c("7", "Números"), c("8", "Ropa", 10, 0),
    c("9", "Verbos", 1, 1, "2026-12-01"), c("10", "Frutas", 0, 2, "2026-12-05"),
  ];
  const out = selectFeatured(themes, 6, familyOf, order).map((x) => x.title);
  assert.deepEqual(out.slice(0, 2), ["Frutas", "Verbos"]);
  // tras las empezadas, una nueva por familia en el orden de las familias
  assert.deepEqual(out.slice(2), ["Adjetivos", "Comidas", "Familia", "Viajes"]);
  assert.ok(!out.includes("Ropa"), "la completa no entra si hay otras");
});

test("portada: sin nada empezado reparte familias; si faltan, rellena con empezadas y completas", () => {
  assert.deepEqual(selectFeatured([c("1", "Adjetivos"), c("2", "Adverbios"), c("3", "Comidas")], 3, familyOf, order).map((x) => x.title), ["Adjetivos", "Comidas", "Adverbios"]);
  const few = selectFeatured([c("1", "Ropa", 10, 0), c("2", "Verbos", 1, 0, "2026-12-01")], 6, familyOf, order);
  assert.deepEqual(few.map((x) => x.title), ["Verbos", "Ropa"]);
});

test("buscador y filtros", () => {
  const list = [c("1", "Países y ciudades"), c("2", "Comidas", 0, 3), c("3", "Ropa", 10, 0)];
  assert.deepEqual(filterCollections(list, "all", "PAISES").map((x) => x.id), ["1"]);
  assert.deepEqual(filterCollections(list, "started", "").map((x) => x.id), ["2"]);
  assert.deepEqual(filterCollections(list, "done", "o").map((x) => x.id), ["3"]);
  assert.deepEqual(filterCollections(list, "new", "").map((x) => x.id), ["1"]);
  assert.equal(parseCollectionFilter("xx"), "all");
  assert.equal(parseCollectionFilter("done"), "done");
});
