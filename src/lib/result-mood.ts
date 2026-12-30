// Qué cara pone Xiaomo al terminar (D51): según cómo salió, no solo celebrar o quedarse tranquilo.
// Lógica pura; la pinta ResultsLayout (components/student/practice/practice-results.tsx).

export type ResultMood = "all" | "most" | "half" | "few" | "none" | "recovered" | "learned" | "reviewed";

/** Los dibujos de cada caso. «none» y «recovered» usan uno prestado hasta tener el suyo («te acompaña» y «orgulloso»). */
export const MOOD_FACE = {
  all: "celebrating",
  most: "happy",
  half: "encouraging",
  few: "neutral",
  none: "neutral",
  recovered: "happy",
  learned: "studying",
  reviewed: "default",
} as const satisfies Record<ResultMood, string>;

/**
 * `right` de `total` comprobadas, contando lo recuperado al reforzar. `recovered`: falló alguna y ya las recuperó todas.
 * Sin nada comprobado no hay nota que mirar: saluda.
 */
export function resultMood(right: number, total: number, recovered = false): ResultMood {
  if (total <= 0) return "reviewed";
  if (right >= total) return recovered ? "recovered" : "all";
  if (right <= 0) return "none";
  const share = right / total;
  return share >= 0.7 ? "most" : share >= 0.4 ? "half" : "few";
}
