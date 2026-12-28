import "server-only";

import { cache } from "react";
import { cacheLife } from "next/cache";
import { getHomeClass } from "./class-data";
import { HOME_MEMORY } from "./home-memory";
import { createClient, inPrivateCache } from "./supabase/server";
import { getStreak } from "./student-progress";
import { listThemesWithProgress } from "./student-practice";
import { getDueWords, getHomeStats } from "./student-stats";
import { getLastWeekGlance } from "./student-week";

// Lo que lee el inicio del alumno: todo de una vez, en paralelo, en una «foto».
//
// 'use cache: private': son datos de cada alumno (lee su sesión), así que Next no los guarda
// en el servidor entre visitas; pero le dice al navegador que puede reusar la página ya
// armada durante `stale` segundos. Al volver al inicio desde una práctica, la página sale al
// instante desde la memoria del navegador, y HomeRefresher pide la foto nueva por detrás
// (con las cifras marcadas como «calculando» mientras tanto). Ver student-home.tsx.
async function loadSnapshot() {
  "use cache: private";
  cacheLife(HOME_MEMORY);
  return inPrivateCache(readSnapshot);
}

async function readSnapshot() {
  const supabase = await createClient();
  const [dueCards, dueWrite, stats, anyState, streak, themes, todayClass, lastWeek] = await Promise.all([
    getDueWords("recognize"),
    getDueWords("write"),
    getHomeStats(),
    supabase.from("student_word_state").select("sense_id").limit(1),
    getStreak(),
    listThemesWithProgress(),
    // Sin plan, Inicio sigue: muestra el repaso, como antes de tener clase.
    getHomeClass().catch((e: unknown) => {
      console.error("Inicio, clase de hoy:", e instanceof Error ? e.message : (e as { message?: string })?.message);
      return null;
    }),
    // Solo un aviso: si no se puede leer, no sale.
    getLastWeekGlance().catch(() => null),
  ]);
  // Alumno nuevo: sin práctica registrada, sin palabras con estado de repaso (estudiar o
  // acertar en Emparejar deja estado pero no evento) y nada que repasar.
  const isNew = stats.wordsPracticed === 0 && (anyState.data ?? []).length === 0 && dueCards.length + dueWrite.length === 0;
  return { dueCards, dueWrite, stats, streak, themes, todayClass, lastWeek, isNew, takenAt: Date.now() };
}

/** La foto del inicio; cache(): los bloques la comparten en una misma visita. */
export const homeSnapshot = cache(loadSnapshot);
export type HomeSnapshot = Awaited<ReturnType<typeof loadSnapshot>>;
