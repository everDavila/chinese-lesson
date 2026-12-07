"use client";

import { useTranslations } from "next-intl";
import type { Rating } from "./student-store";

// Etiquetas visibles de las cuatro valoraciones, en el idioma de la interfaz
// (messages/*.json → Ratings). Los valores internos siguen siendo 1–4 y no cambian:
// ni el algoritmo de repaso ni los datos guardados dependen del texto.
const KEY = { 1: "unknown", 2: "hard", 3: "good", 4: "easy" } as const;

export function useRatingLabel() {
  const t = useTranslations("Ratings");
  return (value: Rating) => t(KEY[value]);
}
