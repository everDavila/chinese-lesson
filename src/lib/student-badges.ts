import "server-only";
import { masteryBadges, streakBadges, type MasteryBadge, type StreakBadge } from "./badges.ts";
import { getStreak } from "./student-progress.ts";
import { listThemesWithProgress, type ThemeProgress } from "./student-practice.ts";

export type StudentBadges = { mastery: MasteryBadge[]; streak: StreakBadge[]; themes: Map<string, ThemeProgress> };

// Insignias del alumno, derivadas del avance por tema y de la racha (sin tabla nueva).
// Dos consultas ya existentes y en paralelo; si una falla, falla todo el bloque (la página lo avisa).
export async function getStudentBadges(): Promise<StudentBadges> {
  const [themes, streak] = await Promise.all([listThemesWithProgress(), getStreak()]);
  return {
    mastery: masteryBadges(themes),
    streak: streakBadges(streak.best),
    themes: new Map(themes.map((t) => [t.id, t])),
  };
}
