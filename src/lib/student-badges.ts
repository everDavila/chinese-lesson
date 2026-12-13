import "server-only";
import { masteryBadges, skillBadges, streakBadges, type MasteryBadge, type SkillBadge, type StreakBadge } from "./badges.ts";
import { getRadioStars } from "./student-games.ts";
import { getStreak } from "./student-progress.ts";
import { listThemesWithProgress, type ThemeProgress } from "./student-practice.ts";

export type StudentBadges = { mastery: MasteryBadge[]; streak: StreakBadge[]; skill: SkillBadge[]; themes: Map<string, ThemeProgress> };

// Insignias del alumno, derivadas del avance por tema y de la racha (sin tabla nueva).
// Dos consultas ya existentes y en paralelo; si una falla, falla todo el bloque (la página lo avisa).
export async function getStudentBadges(): Promise<StudentBadges> {
  // Las estrellas de los juegos son opcionales: si su tabla no responde, solo faltan esas insignias.
  const [themes, streak, radio] = await Promise.all([listThemesWithProgress(), getStreak(), getRadioStars().catch(() => null)]);
  return {
    mastery: masteryBadges(themes),
    streak: streakBadges(streak.best),
    skill: radio ? skillBadges(radio) : [],
    themes: new Map(themes.map((t) => [t.id, t])),
  };
}
