import { findStruggles, type PastAnswer, type Struggle } from "./answer-memory.ts";
import { addDays, dayKey } from "./student-time.ts";

// «Resumen semanal» (BRIEF-RESUMEN-SEMANAL.md): qué cambió en una semana cerrada, de lunes a domingo, hora
// de Lima. Funciones puras y sin IA: cada cifra sale de lo que ya se guarda.

/** Con menos días de práctica no se dice qué cuesta. */
export const MIN_DAYS = 2;
export const MAX_STILL = 3;

/** El lunes de la semana de un día. */
export function mondayOf(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return addDays(day, -((weekday + 6) % 7));
}

/** La última semana ya terminada. */
export const lastClosedWeek = (today: string) => addDays(mondayOf(today), -7);

/** La semana pedida en la URL, si es una semana cerrada; si no, la última. */
export function parseWeek(value: string | undefined, today: string): string {
  const last = lastClosedWeek(today);
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00Z`))) return last;
  const monday = mondayOf(value);
  return monday < last ? monday : last;
}

/** El instante en que empieza un día en Lima (UTC-5, sin horario de verano). */
export const startOfDay = (day: string) => new Date(`${day}T00:00:00-05:00`).toISOString();

type Session = { started_at: string; active_ms: number };
/** Un intento con tarjetas o trazos, de lo más viejo a lo más nuevo. */
export type WeekEvent = { sense_id: string; outcome: string; at: string };

/** Una palabra que conoció en una clase: esa ficha no guarda intento, así que se cuenta aparte. */
export type MetWord = { sense_id: string; at: string };

export type Week = {
  /** Lunes y domingo. */
  start: string;
  end: string;
  days: { day: string; minutes: number }[];
  activeDays: number;
  minutes: number;
  /** Minutos de la semana anterior; null si no practicó: no hay con qué comparar. */
  previousMinutes: number | null;
  newWords: number;
  /** Palabras que ahora recuerda (dos últimos intentos bien) y el domingo anterior no. */
  nowKnown: number;
  /** Le costaban al empezar la semana y ya no. */
  beaten: Struggle[];
  still: Struggle[];
};

/** Menos de un minuto cuenta como uno: el día sí se practicó. */
const toMinutes = (ms: number) => (ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : 0);

/** Misma regla que «Palabras que recuerdas» del inicio: los dos últimos intentos, bien. */
function knownWords(events: readonly WeekEvent[]): Set<string> {
  const last = new Map<string, [string, string | undefined]>();
  for (const e of events) last.set(e.sense_id, [e.outcome, last.get(e.sense_id)?.[0]]);
  return new Set([...last].filter(([, [a, b]]) => a === "correct" && b === "correct").map(([id]) => id));
}

/** `events` y `sessions` desde siempre o al menos desde la semana anterior; `answers`, con historia suficiente para «Lo que te cuesta». */
export function buildWeek(start: string, { sessions, events, answers, met = [] }: { sessions: readonly Session[]; events: readonly WeekEvent[]; answers: readonly PastAnswer[]; met?: readonly MetWord[] }): Week {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const msByDay = new Map<string, number>();
  for (const s of sessions) if (s.active_ms > 0) msByDay.set(dayKey(s.started_at), (msByDay.get(dayKey(s.started_at)) ?? 0) + s.active_ms);
  const minutesOn = (day: string) => toMinutes(msByDay.get(day) ?? 0);
  const total = (list: string[]) => list.reduce((sum, d) => sum + minutesOn(d), 0);

  // Postgres devuelve «+00:00» y JS «Z»: los instantes se comparan como números, no como texto.
  const from = Date.parse(startOfDay(start));
  const to = Date.parse(startOfDay(addDays(start, 7)));
  const time = (x: { at: string }) => Date.parse(x.at);

  const past = events.filter((e) => time(e) < to).sort((a, b) => time(a) - time(b));
  const before = past.filter((e) => time(e) < from);
  const seen = [...past, ...met.filter((m) => time(m) < to)];
  const seenBefore = new Set(seen.filter((e) => time(e) < from).map((e) => e.sense_id));
  const knownBefore = knownWords(before);

  const known = answers.filter((a) => time(a) < to);
  const hard = findStruggles(known);
  const hardBefore = findStruggles(known.filter((a) => time(a) < from));
  const stillKeys = new Set(hard.map((s) => s.key));

  const previousMinutes = total(days.map((d) => addDays(d, -7)));
  return {
    start,
    end: days[6],
    days: days.map((day) => ({ day, minutes: minutesOn(day) })),
    activeDays: days.filter((d) => minutesOn(d) > 0).length,
    minutes: total(days),
    previousMinutes: previousMinutes || null,
    newWords: new Set(seen.filter((e) => !seenBefore.has(e.sense_id)).map((e) => e.sense_id)).size,
    nowKnown: [...knownWords(past)].filter((id) => !knownBefore.has(id)).length,
    beaten: hardBefore.filter((s) => !stillKeys.has(s.key)),
    still: hard.slice(0, MAX_STILL),
  };
}

/** Días y minutos de la última semana cerrada, para el aviso de Inicio; null si no practicó. */
export function weekGlance(today: string, sessions: readonly Session[]): { days: number; minutes: number } | null {
  const { activeDays, minutes } = buildWeek(lastClosedWeek(today), { sessions, events: [], answers: [] });
  return activeDays ? { days: activeDays, minutes } : null;
}

/** «2 h 5 min», «48 min». */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 && `${h} h`, (m > 0 || h === 0) && `${m} min`].filter(Boolean).join(" ");
}

/** La frase del total, con la semana anterior solo si la hubo. */
export function totalText({ minutes, previousMinutes }: Pick<Week, "minutes" | "previousMinutes">): string {
  const total = `${durationText(minutes)} en total`;
  if (previousMinutes === null) return `${total}.`;
  const diff = minutes - previousMinutes;
  if (diff === 0) return `${total}, igual que la semana anterior.`;
  return `${total}, ${durationText(Math.abs(diff))} ${diff > 0 ? "más" : "menos"} que la semana anterior.`;
}
