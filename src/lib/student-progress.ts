import "server-only";

import type { Skill } from "@/actions/student";
import { memo } from "./memo";
import { masteryStars, type Stage } from "./srs";
import { createClient } from "./supabase/server";
import { computeStreak, dayKey, lastDays } from "./student-time";
import { buildActivity, type Activity, type Period } from "./student-activity";

// Datos del panel del alumno: progreso por nivel HSK, rastreador, racha, meta
// diaria y favoritas. Todo se calcula al vuelo; RLS limita a las filas propias.

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Trae todas las filas de una consulta paginando de 1000 en 1000 (tope de PostgREST). */
async function pageAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await build(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** «known»: la marcó «Ya la sé» y va por su escalera (vuelve a los 30 y 90 días) o ya está retirada. Cuenta como dominada. */
export type WordStatus = "none" | "progress" | "mastered" | "known" | "dismissed";

/** Una palabra, varias habilidades: descartada si alguna lo está; dominada solo si todas lo están. */
export function combineStatus(stages: Stage[]): WordStatus {
  if (!stages.length) return "none";
  if (stages.includes("dismissed")) return "dismissed";
  return stages.every((s) => s === "mastered") ? "mastered" : "progress";
}

export const LEVELS = [1, 2, 3, 4, 5, 6, 7] as const; // 7 = banda avanzada 7–9

// ── Progreso por nivel ──────────────────────────────────────────────────
export type LevelProgress = { level: number; total: number; mastered: number; inProgress: number; dismissed: number };

type StateWithLevel = { sense_id: string; stage: Stage; senses: { word_levels: { level: number; standard: string }[] } | null };

export async function getLevelProgress(skill: Skill): Promise<LevelProgress[]> {
  const supabase = await createClient();
  const [totals, states] = await Promise.all([
    Promise.all(
      LEVELS.map((level) =>
        supabase.from("word_levels").select("id", { count: "exact", head: true }).eq("standard", "hsk-3.0").eq("level", level),
      ),
    ),
    pageAll<StateWithLevel>((from, to) =>
      supabase
        .from("student_word_state")
        .select("sense_id, stage, senses(word_levels(level, standard))")
        .eq("skill", skill)
        .range(from, to) as unknown as PromiseLike<{ data: StateWithLevel[] | null }>,
    ),
  ]);

  const stagesBySense = new Map<string, Stage[]>();
  const levelOf = new Map<string, number>();
  for (const r of states) {
    stagesBySense.set(r.sense_id, [...(stagesBySense.get(r.sense_id) ?? []), r.stage]);
    const wl = r.senses?.word_levels?.find((w) => w.standard === "hsk-3.0");
    if (wl) levelOf.set(r.sense_id, wl.level);
  }

  const result: LevelProgress[] = LEVELS.map((level, i) => ({
    level,
    total: totals[i].count ?? 0,
    mastered: 0,
    inProgress: 0,
    dismissed: 0,
  }));
  for (const [senseId, stages] of stagesBySense) {
    const row = result.find((r) => r.level === levelOf.get(senseId));
    if (!row) continue;
    const status = combineStatus(stages);
    if (status === "mastered") row.mastered += 1;
    else if (status === "progress") row.inProgress += 1;
    else if (status === "dismissed") row.dismissed += 1;
  }
  return result;
}

// ── Rastreador de un nivel ──────────────────────────────────────────────
export type TrackedWord = { senseId: string; hanzi: string; pinyin: string; meaningEs: string; meaningEn: string; status: WordStatus };

type SenseText = { pinyin: string | null; meaning_es: string | null; meaning_en: string | null };
type LevelRow = { sense_id: string | null; words: { hanzi: string } | { hanzi: string }[] | null; senses: SenseText | SenseText[] | null };

/** Las palabras de un nivel en orden de temario, con pinyin y significado (el mapa y la lista los muestran):
 * catálogo, igual para todos; en 7–9 son ~5 600 filas (6 viajes). */
const levelCatalog = (supabase: Supabase, level: number) =>
  memo(`level-words-v2:${level}`, 10 * 60 * 1000, () =>
    pageAll<LevelRow>((from, to) =>
      supabase
        .from("word_levels")
        .select("sense_id, words(hanzi), senses(pinyin, meaning_es, meaning_en)")
        .eq("standard", "hsk-3.0")
        .eq("level", level)
        .order("source_order", { ascending: true })
        .range(from, to) as unknown as PromiseLike<{ data: LevelRow[] | null }>,
    ),
  );

export async function getLevelWords(level: number, skill: Skill): Promise<TrackedWord[]> {
  const supabase = await createClient();
  const [words, states] = await Promise.all([
    levelCatalog(supabase, level),
    pageAll<{ sense_id: string; stage: Stage; last_outcome: string | null }>((from, to) =>
      supabase.from("student_word_state").select("sense_id, stage, last_outcome").eq("skill", skill).range(from, to) as unknown as PromiseLike<{ data: { sense_id: string; stage: Stage; last_outcome: string | null }[] | null }>,
    ),
  ]);
  const stages = new Map<string, Stage[]>();
  const known = new Set<string>();
  for (const s of states) {
    stages.set(s.sense_id, [...(stages.get(s.sense_id) ?? []), s.stage]);
    if (s.stage === "mastered" && s.last_outcome === "known") known.add(s.sense_id);
  }
  return words
    .filter((w): w is typeof w & { sense_id: string } => !!w.sense_id)
    .map((w) => {
      const word = Array.isArray(w.words) ? w.words[0] : w.words;
      const sense = Array.isArray(w.senses) ? w.senses[0] : w.senses;
      const status = combineStatus(stages.get(w.sense_id) ?? []);
      return {
        senseId: w.sense_id,
        hanzi: word?.hanzi ?? "?",
        pinyin: sense?.pinyin ?? "",
        meaningEs: sense?.meaning_es ?? "",
        meaningEn: sense?.meaning_en ?? "",
        status: status === "mastered" && known.has(w.sense_id) ? "known" : status,
      };
    });
}

// ── Actividad diaria (Mi ritmo de Perfil) ────────────────────────────────
export async function getActivity(period: Period): Promise<Activity> {
  const supabase = await createClient();
  // Un día de margen: el corte de día es el de Lima y `buildActivity` filtra por él.
  const since = new Date(Date.now() - (period + 1) * 86_400_000).toISOString();
  const [sessions, first] = await Promise.all([
    supabase.from("student_sessions").select("started_at, active_ms").gte("started_at", since).order("started_at", { ascending: false }).limit(1000),
    supabase.from("student_sessions").select("started_at").gt("active_ms", 0).order("started_at", { ascending: true }).limit(1),
  ]);
  if (sessions.error || first.error) throw new Error("activity");
  const firstAt = (first.data?.[0] as { started_at: string } | undefined)?.started_at;
  return buildActivity((sessions.data ?? []) as { started_at: string; active_ms: number }[], dayKey(Date.now()), period, firstAt ? dayKey(firstAt) : null);
}

// ── Racha y meta diaria ─────────────────────────────────────────────────
export type Streak = {
  current: number;
  best: number;
  /** Días libres usados en la racha actual (uno por semana no la rompe). */
  rested: number;
  week: { day: string; done: boolean; today: boolean }[];
  todayMs: number;
  goalMinutes: number;
};

export const DEFAULT_GOAL_MINUTES = 10;
export const GOAL_OPTIONS = [5, 10, 15, 20, 30, 45, 60];

export async function getStreak(): Promise<Streak> {
  const supabase = await createClient();
  const [sessions, settings] = await Promise.all([
    supabase.from("student_sessions").select("started_at, active_ms").order("started_at", { ascending: false }).limit(1000),
    supabase.from("student_settings").select("daily_goal_minutes").maybeSingle(),
  ]);
  const today = dayKey(Date.now());
  const days = new Set<string>();
  let todayMs = 0;
  for (const s of (sessions.data ?? []) as { started_at: string; active_ms: number }[]) {
    if (s.active_ms <= 0) continue;
    const key = dayKey(s.started_at);
    days.add(key);
    if (key === today) todayMs += s.active_ms;
  }
  const { current, best, rested } = computeStreak(days, today);
  return {
    current,
    best,
    rested,
    week: lastDays(today, 7).map((day) => ({ day, done: days.has(day), today: day === today })),
    todayMs,
    goalMinutes: (settings.data?.daily_goal_minutes as number | undefined) ?? DEFAULT_GOAL_MINUTES,
  };
}

// ── Favoritas y estrellas ───────────────────────────────────────────────
export async function getBookmarkIds(supabase?: Supabase): Promise<string[]> {
  const client = supabase ?? (await createClient());
  const rows = await pageAll<{ sense_id: string }>((from, to) =>
    client.from("student_bookmarks").select("sense_id").range(from, to) as unknown as PromiseLike<{ data: { sense_id: string }[] | null }>,
  );
  return rows.map((r) => r.sense_id);
}

/** Ids de las frases que el alumno marcó como favoritas. */
export async function getSentenceBookmarkIds(supabase?: Supabase): Promise<string[]> {
  const client = supabase ?? (await createClient());
  const rows = await pageAll<{ sentence_id: string }>((from, to) =>
    client.from("student_sentence_bookmarks").select("sentence_id").range(from, to) as unknown as PromiseLike<{ data: { sentence_id: string }[] | null }>,
  );
  return rows.map((r) => r.sentence_id);
}

export type FavoriteSentence = {
  id: string;
  zh: string;
  pinyin: string;
  es: string;
  /** Palabra de la que sale la frase, para mostrarla como contexto. */
  hanzi: string;
  savedAt: string;
};

/** Las frases favoritas con su texto, de la más reciente a la más antigua. */
export async function getFavoriteSentences(): Promise<FavoriteSentence[]> {
  const supabase = await createClient();
  const rows = await pageAll<{
    created_at: string;
    sentences: { id: string; zh: string; pinyin: string; translation_es: string | null; senses: { words: { hanzi: string } | { hanzi: string }[] } | null } | null;
  }>((from, to) =>
    supabase
      .from("student_sentence_bookmarks")
      .select("created_at, sentences(id, zh, pinyin, translation_es, senses(words(hanzi)))")
      .order("created_at", { ascending: false })
      .range(from, to) as unknown as PromiseLike<{ data: never[] | null }>,
  );
  return rows.flatMap((r) => {
    const s = r.sentences;
    if (!s) return [];
    const word = Array.isArray(s.senses?.words) ? s.senses?.words[0] : s.senses?.words;
    return [{ id: s.id, zh: s.zh, pinyin: s.pinyin, es: s.translation_es ?? "", hanzi: word?.hanzi ?? "", savedAt: r.created_at }];
  });
}

/** Estrellas (0–3) de unas palabras: la mejor de sus habilidades. */
export async function getStars(senseIds: string[]): Promise<Map<string, 0 | 1 | 2 | 3>> {
  const out = new Map<string, 0 | 1 | 2 | 3>();
  if (!senseIds.length) return out;
  const supabase = await createClient();
  const { data } = await supabase
    .from("student_word_state")
    .select("sense_id, stage, interval_days")
    .in("sense_id", senseIds);
  for (const r of (data ?? []) as { sense_id: string; stage: Stage; interval_days: number }[]) {
    const stars = masteryStars({ stage: r.stage, intervalDays: Number(r.interval_days) });
    out.set(r.sense_id, Math.max(out.get(r.sense_id) ?? 0, stars) as 0 | 1 | 2 | 3);
  }
  return out;
}

// ── Proyección ──────────────────────────────────────────────────────────
/** Día (hora de Lima) en que el alumno empezó cada palabra: el de su primer evento. */
export async function getFirstSeenDays(): Promise<string[]> {
  const supabase = await createClient();
  const rows = await pageAll<{ sense_id: string; at: string }>((from, to) =>
    supabase.from("student_events").select("sense_id, at").order("at", { ascending: true }).range(from, to) as unknown as PromiseLike<{ data: { sense_id: string; at: string }[] | null }>,
  );
  const first = new Map<string, string>();
  for (const r of rows) if (!first.has(r.sense_id)) first.set(r.sense_id, dayKey(r.at));
  return [...first.values()];
}

// ── «Ya la sé» y descartadas ────────────────────────────────────────────
/** Si la palabra salió del repaso por decisión del alumno: «Ya la sé» (en su escalera o retirada) o descartada. */
export async function getWordRemoval(senseId: string): Promise<"known" | "dismissed" | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("student_word_state").select("stage, last_outcome").eq("sense_id", senseId);
  const rows = (data ?? []) as { stage: Stage; last_outcome: string | null }[];
  if (rows.some((r) => r.stage === "dismissed")) return "dismissed";
  if (rows.some((r) => r.stage === "mastered" && r.last_outcome === "known")) return "known";
  return null;
}
