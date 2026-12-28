// Precisión por habilidad: de los intentos de cada habilidad, cuántos fueron
// aciertos. «Ya la sé» (known) cuenta como acierto; rendirse, no. Pura: sin
// acceso a datos, para probarla sola.
export type SkillKey = "recognize" | "write";
export type SkillAccuracy = { skill: SkillKey; attempts: number; correct: number; percent: number | null };

type Attempt = { skill: string; outcome: string; rating: number | null };

/**
 * Emparejar solo deja como intento lo fallado (sirve para el repaso y las palabras difíciles); lo acertado
 * queda como palabra vista. Contar esos fallos sin sus aciertos hundiría el porcentaje, así que no entran.
 * Se reconocen porque la tarjeta siempre trae valoración.
 */
const missOnly = (e: Attempt) => e.skill === "recognize" && e.outcome === "wrong" && e.rating === null;

export function accuracyBySkill(events: Attempt[]): SkillAccuracy[] {
  return (["recognize", "write"] as const).map((skill) => {
    const list = events.filter((e) => e.skill === skill && !missOnly(e));
    const correct = list.filter((e) => e.outcome === "correct" || e.outcome === "known").length;
    return { skill, attempts: list.length, correct, percent: list.length ? Math.round((correct / list.length) * 100) : null };
  });
}
