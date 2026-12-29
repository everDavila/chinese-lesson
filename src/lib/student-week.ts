import "server-only";

import { parsePlan } from "./class-plan";
import { MIN_DAYS, buildWeek, lastClosedWeek, parseWeek, startOfDay, weekGlance, type MetWord, type Week, type WeekEvent } from "./weekly-summary";
import { describeStruggles, loadAnswers, type StruggleView } from "./student-struggles";
import { addDays, dayKey } from "./student-time";
import { createClient } from "./supabase/server";

// Datos del «Resumen semanal». RLS limita todo a las filas del propio alumno. Si algo no se puede leer,
// lanza: una cifra a medias sería peor que un aviso.

export type WeekView = Omit<Week, "beaten" | "still"> & {
  beaten: StruggleView[];
  still: StruggleView[];
  /** Lo que toca repasar hoy; null en semanas pasadas, donde no hay nada que proponer. */
  due: { count: number; ids: string[] } | null;
  hasPrevious: boolean;
  hasNext: boolean;
};

/** La semana que se pide en la URL, contada desde hoy. */
export const requestedWeek = (value: string | undefined) => parseWeek(value, dayKey(Date.now()));

const PAGE = 1000;
type Page = PromiseLike<{ data: unknown; error: { message: string } | null }>;
async function readAll<T>(what: string, page: (from: number, to: number) => Page): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(`Resumen semanal, ${what}: ${error.message}`);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

type ClassRow = { created_at: string; block: number; plan: unknown };
/** Las palabras nuevas de las clases en las que llegó a pasar ese bloque. */
const metIn = (rows: readonly ClassRow[]): MetWord[] =>
  rows.flatMap(({ created_at, block, plan: raw }) => {
    const plan = parsePlan(raw);
    const index = plan ? plan.blocks.findIndex((b) => b.kind === "nuevas") : -1;
    return plan && index >= 0 && block > index ? (plan.blocks[index].senses ?? plan.newSenses).map((sense_id) => ({ sense_id, at: created_at })) : [];
  });

/** Lo justo para el aviso de Inicio: una sola lectura. */
export async function getLastWeekGlance(): Promise<{ days: number; minutes: number } | null> {
  const supabase = await createClient();
  const today = dayKey(Date.now());
  const start = lastClosedWeek(today);
  const sessions = await readAll<{ started_at: string; active_ms: number }>("aviso", (from, to) =>
    supabase.from("student_sessions").select("started_at, active_ms").gt("active_ms", 0).gte("started_at", startOfDay(start)).lt("started_at", startOfDay(addDays(start, 7))).order("started_at").order("id").range(from, to));
  return weekGlance(today, sessions);
}

export async function getWeek(start: string): Promise<WeekView> {
  const supabase = await createClient();
  const today = dayKey(Date.now());
  const isLast = start === lastClosedWeek(today);
  const until = startOfDay(addDays(start, 7));
  const [sessions, events, classes, answers, first, due] = await Promise.all([
    readAll<{ started_at: string; active_ms: number }>("sesiones", (from, to) =>
      supabase.from("student_sessions").select("started_at, active_ms").gt("active_ms", 0).gte("started_at", startOfDay(addDays(start, -7))).lt("started_at", until).order("started_at").order("id").range(from, to)),
    readAll<WeekEvent>("intentos", (from, to) =>
      supabase.from("student_events").select("sense_id, outcome, at").lt("at", until).order("at").order("id").range(from, to)),
    readAll<ClassRow>("clases", (from, to) =>
      supabase.from("student_classes").select("created_at, block, plan").lt("created_at", until).order("created_at").order("id").range(from, to)),
    loadAnswers(until),
    supabase.from("student_sessions").select("started_at").gt("active_ms", 0).order("started_at").limit(1),
    isLast
      ? supabase.from("student_word_state").select("sense_id", { count: "exact" }).eq("skill", "recognize").neq("stage", "dismissed").lte("due_at", new Date().toISOString()).order("due_at").limit(10)
      : null,
  ]);
  if (!answers || first.error || due?.error) throw new Error("Resumen semanal: no se pudo leer");
  const week = buildWeek(start, { sessions, events, answers, met: metIn(classes) });
  const enough = week.activeDays >= MIN_DAYS;
  const [beaten, still] = enough ? await Promise.all([describeStruggles(week.beaten), describeStruggles(week.still)]) : [[], []];
  const firstAt = (first.data?.[0] as { started_at: string } | undefined)?.started_at;
  return {
    ...week,
    beaten,
    still,
    due: due && { count: due.count ?? 0, ids: (due.data ?? []).map((r) => r.sense_id as string) },
    hasPrevious: firstAt !== undefined && dayKey(firstAt) < start,
    hasNext: !isLast,
  };
}

const word = (senseId: string, hanzi: string, pinyin: string, meaningEs: string) => ({ senseId, hanzi, pinyin, meaningEs });
const base = { toneOnly: false, attempts: 0, lastAt: "" };

/** Una semana inventada, para quien mira el laboratorio sin cuenta y para ver la pantalla completa. */
export const EXAMPLE_WEEK: WeekView = {
  start: "2027-01-04",
  end: "2027-01-10",
  days: [22, 0, 31, 18, 0, 40, 14].map((minutes, i) => ({ day: addDays("2027-01-04", i), minutes })),
  activeDays: 5,
  minutes: 125,
  previousMinutes: 95,
  newWords: 20,
  nowKnown: 14,
  beaten: [{ ...base, type: "grammar", key: "g:zai-lugar", exercise: "gramatica", words: [], pointTitle: "在 + lugar + verbo", misses: 4, attempts: 9, href: "/estudiante?ejercicio=gramatica" }],
  still: [
    { ...base, type: "tones", key: "t:2-3", exercise: "tonos", tones: [2, 3], words: [], misses: 6, attempts: 14, href: "/estudiante?ejercicio=tonos" },
    { ...base, type: "pair", key: "p", exercise: "escuchar", words: [word("a", "买", "mǎi", "comprar"), word("b", "卖", "mài", "vender")], toneOnly: true, misses: 5, attempts: 9, href: "/estudiante" },
    { ...base, type: "grammar", key: "g:le", exercise: "gramatica", words: [], pointTitle: "verbo + 了: acción completada", misses: 3, attempts: 5, href: "/estudiante?ejercicio=gramatica" },
  ],
  due: { count: 18, ids: [] },
  hasPrevious: false,
  hasNext: false,
};
