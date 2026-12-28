import "server-only";

import level1 from "../../contenido/hsk3-level1.json";
import level2 from "../../contenido/hsk3-level2.json";
import level3 from "../../contenido/hsk3-level3.json";
import meanings1 from "../../contenido/significados-hsk1-sin-curar.json";
import meanings2 from "../../contenido/significados-hsk2-sin-curar.json";
import meanings3 from "../../contenido/significados-hsk3-sin-curar.json";
import { wordsFromLists, type PlacementWord } from "./placement";

// Las palabras de la «Prueba de nivel»: las 1000 de HSK 3.0 niveles 1–3 con los mismos significados (sin
// curar) que usa Practicar. Se leen del repo, sin base: la prueba no depende de lo que el alumno practicó.

let cache: PlacementWord[] | null = null;

export function placementWords(): PlacementWord[] {
  cache ??= [
    ...wordsFromLists(1, level1.words, meanings1.meanings),
    ...wordsFromLists(2, level2.words, meanings2.meanings),
    ...wordsFromLists(3, level3.words, meanings3.meanings),
  ];
  return cache;
}
