import { dayKey, lastDays } from "./student-time.ts";

// Actividad diaria del alumno para «Mi ritmo» de Perfil. Pura: recibe las sesiones ya
// leídas y no inventa nada. Un día sin sesiones vale 0 y es un dato real; «sin historial»
// (aún no existía la cuenta) se distingue con `limited`.
export const PERIODS = [7, 30] as const;
export type Period = (typeof PERIODS)[number];
export const parsePeriod = (v: string | undefined): Period => (v === "30" ? 30 : 7);

export type ActivityDay = { day: string; ms: number; today: boolean };
export type Activity = {
  period: Period;
  days: ActivityDay[];
  totalMs: number;
  /** Días del periodo con práctica registrada. */
  activeDays: number;
  /** Promedio por día con práctica (no por día del calendario). */
  avgMs: number;
  /** Hay sesiones registradas en el periodo. */
  hasData: boolean;
  /** La cuenta tiene menos historial que el periodo: los primeros días no son «ceros», son anteriores. */
  limited: boolean;
};

export function buildActivity(sessions: { started_at: string; active_ms: number }[], today: string, period: Period, firstDay: string | null): Activity {
  const keys = lastDays(today, period);
  const byDay = new Map<string, number>();
  for (const s of sessions) {
    if (s.active_ms <= 0) continue;
    const k = dayKey(s.started_at);
    byDay.set(k, (byDay.get(k) ?? 0) + s.active_ms);
  }
  const days = keys.map((day) => ({ day, ms: byDay.get(day) ?? 0, today: day === today }));
  const totalMs = days.reduce((a, d) => a + d.ms, 0);
  const activeDays = days.filter((d) => d.ms > 0).length;
  return {
    period,
    days,
    totalMs,
    activeDays,
    avgMs: activeDays ? totalMs / activeDays : 0,
    hasData: activeDays > 0,
    limited: firstDay !== null && firstDay > keys[0],
  };
}
