import "server-only";

import { cache } from "react";
import { createClient } from "./supabase/server";
import { getStreak } from "./student-progress";
import { listThemesWithProgress } from "./student-practice";
import { getDueWords, getHomeStats } from "./student-stats";

// Lo que lee el inicio del alumno. Cada bloque del inicio pide lo suyo y se muestra en
// cuanto llega (cada uno va en su <Suspense>). cache(): si dos bloques piden lo mismo en
// una visita, la consulta corre una sola vez.
export const homeDueCards = cache(() => getDueWords("recognize"));
export const homeDueWrite = cache(() => getDueWords("write"));
export const homeStats = cache(getHomeStats);
export const homeStreak = cache(getStreak);
export const homeThemes = cache(listThemesWithProgress);

/** ¿Tiene alguna palabra con estado de repaso? Estudiar o acertar en Emparejar deja estado pero no evento. */
const homeHasState = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("student_word_state").select("sense_id").limit(1);
  return (data ?? []).length > 0;
});

/**
 * Alumno nuevo: sin práctica registrada, sin palabras con estado y nada que repasar.
 * Antes se miraba si tenía un tema empezado, pero eso obligaba a esperar el avance por
 * temas (lo más lento) para pintar el saludo y «Hoy»; un tema empezado ya deja estado.
 */
export const homeIsNew = cache(async () => {
  const [stats, hasState, cards, write] = await Promise.all([homeStats(), homeHasState(), homeDueCards(), homeDueWrite()]);
  return stats.wordsPracticed === 0 && !hasState && cards.length + write.length === 0;
});
