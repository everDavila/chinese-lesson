// Marca visual de un tema mientras no tiene ilustración: los temas con motivo (comida, viajes,
// familia…) usan su icono de trazo fino; los abstractos (gramática y funciones) no tienen
// motivo que dibujar y llevan su propio hanzi, no uno genérico. Son los mismos 12 que el brief
// (docs/BRIEF-ARTE-TEMAS.md) deja sin ilustración. Sin imports de React: lo usan servidor, cliente y pruebas.

import { fold } from "./collection-families.ts";

/** Título del tema abstracto → su hanzi. */
export const ABSTRACT_GLYPHS: Readonly<Record<string, string>> = {
  Adjetivos: "形",
  Adverbios: "副",
  Clasificadores: "量",
  "Palabras interrogativas": "问",
  "Partículas y conectores": "连",
  Pronombres: "代",
  Verbos: "动",
  "Verbos modales": "能",
  "Opiniones y acuerdo": "同",
  "Básico 3": "三",
  Grado: "度",
  "Gustos y preferencias": "喜",
};

const byTitle = new Map(Object.entries(ABSTRACT_GLYPHS).map(([title, glyph]) => [fold(title), glyph] as const));

/** El hanzi de un tema abstracto, o undefined si el tema tiene motivo (y por tanto icono). */
export const abstractGlyph = (title: string): string | undefined => byTitle.get(fold(title));
