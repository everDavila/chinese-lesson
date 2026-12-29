// Qué significa un intento de «Escribir»: su valoración, lo que dice el panel y el trazo que se explica. Pura.
import { suggestRating, type Rating } from "../components/student/student-store.ts";

export type WriteAttempt = {
  /** Por carácter: cuántas veces falló cada trazo (desde 0). */
  misses: Record<number, number>[];
  /** Posición en toda la palabra de cada trazo fallado, uno por fallo. */
  failedStrokes: number[];
  /** Pidió verla («No me sale»). */
  shown: boolean;
  /** Tuvo la guía en algún momento. */
  guided: boolean;
  msToFirstAction: number | null;
  msTotal: number;
};

/** Según los fallos por carácter. Calcarla sin fallos no es «Fácil»: queda en «Bien» y vuelve al día siguiente. */
export function attemptRating(a: WriteAttempt): Rating {
  const rating = suggestRating(a.failedStrokes.length, a.misses.length, a.shown);
  return a.guided && rating === 4 ? 3 : rating;
}

/** El trazo que más falló en un carácter; si empatan, el primero. */
export function worstStroke(misses: Record<number, number>): number | null {
  const strokes = Object.keys(misses).map(Number);
  return strokes.length ? strokes.reduce((worst, s) => (misses[s] > misses[worst] ? s : worst)) : null;
}

export function writeVerdict(a: WriteAttempt): { right: boolean; title: string } {
  const right = attemptRating(a) >= 3;
  if (a.shown) return { right, title: "Te la mostré: vuelve pronto" };
  if (!a.failedStrokes.length) return { right, title: a.guided ? "¡Bien! La próxima, de memoria" : "¡Bien! Sin fallos" };
  const many = a.misses.filter((m) => worstStroke(m) !== null).length > 1;
  return { right, title: `${right ? "¡Bien! Mira" : "Repasa"} ${many ? "los trazos" : "el trazo"} en rojo` };
}
