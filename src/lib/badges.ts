// Insignias de «Juegos» (BRIEF-JUEGOS-RENSHI.md), primer corte: todas DERIVADAS de lo que ya
// existe, sin tabla ni migración. Lógica pura, sin servidor ni React, para poder probarla.
//   · Maestría: una por tema; se gana al dominar TODAS sus palabras (`mastered === words`,
//     habilidad «reconocer», la misma cuenta de «Aprende»).
//   · Constancia: por la mejor racha de días practicando (`Streak.best`); la mejor y no la
//     actual, para que romper la racha no quite una insignia ya ganada.
// Quedan fuera (necesitan guardar eventos de juego): habilidad e insignia dorada.

export const STREAK_STEPS = [3, 7, 14, 30] as const;

export type MasteryBadge = {
  kind: "mastery";
  id: string;
  title: string;
  words: number;
  mastered: number;
  earned: boolean;
  /** Palabras que faltan por dominar. */
  missing: number;
};
export type StreakBadge = { kind: "streak"; id: string; days: number; earned: boolean; /** Días que faltan según tu mejor racha. */ missing: number };
export type Badge = MasteryBadge | StreakBadge;

type ThemeCounts = { id: string; title: string; words: number; mastered: number };

export function masteryBadges(themes: readonly ThemeCounts[]): MasteryBadge[] {
  return themes
    .filter((t) => t.words > 0)
    .map((t) => {
      const mastered = Math.min(t.mastered, t.words);
      return { kind: "mastery" as const, id: t.id, title: t.title, words: t.words, mastered, earned: mastered >= t.words, missing: t.words - mastered };
    });
}

export function streakBadges(bestStreak: number): StreakBadge[] {
  return STREAK_STEPS.map((days) => ({ kind: "streak" as const, id: `streak-${days}`, days, earned: bestStreak >= days, missing: Math.max(0, days - bestStreak) }));
}

/** Cuántas insignias hay ganadas y cuántas existen. */
export const tally = (badges: readonly Badge[]) => ({ earned: badges.filter((b) => b.earned).length, total: badges.length });

/**
 * La siguiente insignia de maestría que conviene perseguir: la que ya empezaste y
 * más cerca está de completarse (mayor fracción dominada; a igualdad, la que menos
 * palabras tiene por dominar). null si no hay ninguna empezada y sin terminar.
 */
export function nextBadge(badges: readonly MasteryBadge[]): MasteryBadge | null {
  let best: MasteryBadge | null = null;
  for (const b of badges) {
    if (b.earned || b.mastered === 0) continue;
    if (!best) { best = b; continue; }
    const f = b.mastered / b.words;
    const g = best.mastered / best.words;
    if (f > g || (f === g && b.missing < best.missing)) best = b;
  }
  return best;
}
