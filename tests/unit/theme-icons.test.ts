import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveThemeIcon, THEME_ICON_NAMES } from "../../src/lib/theme-icons.ts";

test("el icono guardado manda si es válido", () => {
  assert.equal(resolveThemeIcon("Comer fuera", "situations", "plane"), "plane");
});

test("un nombre guardado inválido se ignora y se deduce del título", () => {
  assert.equal(resolveThemeIcon("Comer fuera", "situations", "no-existe"), "utensils");
  assert.equal(resolveThemeIcon("Comer fuera", "situations", ""), "utensils");
});

test("títulos reales del sistema", () => {
  const cases: [string, string][] = [
    ["Compras", "shopping-bag"], ["Transporte", "bus"], ["Salud y cuerpo", "heart-pulse"], ["Vida diaria", "calendar-days"],
    ["Viajes", "plane"], ["Trabajo", "briefcase"], ["Tecnología", "laptop"], ["Sociedad y cultura", "users"],
    ["Medio ambiente", "leaf"], ["Clima y estaciones", "cloud-sun"], ["Ropa", "shirt"], ["Emociones", "smile"],
    ["Hogar", "house"], ["Entretenimiento", "clapperboard"], ["Cultura china", "landmark"], ["Pictogramas", "shapes"],
    ["Frutas", "apple"], ["Colores", "palette"],
    ["Países y ciudades", "map-pin"], ["Lugar y dirección", "map-pin"], ["Tiempo", "clock"], ["Frecuencia", "clock"], ["Clima y estaciones", "cloud-sun"],
  ];
  for (const [title, icon] of cases) assert.equal(resolveThemeIcon(title, "topics"), icon, title);
});

test("quehaceres es limpieza, no casa", () => {
  assert.equal(resolveThemeIcon("Quehaceres del hogar", "topics"), "brush-cleaning");
});

test("sin pista en el título, el icono del grupo", () => {
  assert.equal(resolveThemeIcon("Zzz", "functions"), "message-circle");
  assert.equal(resolveThemeIcon("Zzz", "other"), "library");
});

test("todos los nombres son únicos", () => {
  assert.equal(new Set(THEME_ICON_NAMES).size, THEME_ICON_NAMES.length);
});
