"use server";

import { afterOtherMiss, dismissedState, nextState, type SrsNext, type SrsOutcome, type Stage } from "@/lib/srs";
import { createClient } from "@/lib/supabase/server";

// Avance del alumno con cuenta (docs/DISENO-AVANCE-ESTUDIANTE.md). Sin sesión
// no se guarda nada y la tarjeta sigue funcionando con su avance local. RLS
// obliga a que cada fila sea del propio alumno; aquí solo se valida la forma.

export type Skill = "recognize" | "write";

export type PracticeEventInput = {
  /** Habilidad practicada; por defecto la escritura (el ejercicio de trazos). */
  skill?: Skill;
  /** Se preguntó de oído: fallar no baja la tarjeta de lectura que ya se ganó sus días. */
  notReading?: boolean;
  /** Como se llamaba antes: puede venir en la cola de un celular que aún no lo envió. */
  byEar?: boolean;
  sessionId: string;
  senseId: string;
  outcome: "correct" | "wrong" | "gave_up" | "known";
  rating: 1 | 2 | 3 | 4 | null;
  mistakes: number;
  strokesTotal: number | null;
  failedStrokes: number[];
  usedHelp: boolean;
  msToFirstAction: number | null;
  msTotal: number | null;
  /** Tiempo activo acumulado de la sesión, con corte de inactividad de 3 minutos. */
  activeMs: number;
  at?: string;
  /** Id del evento, generado en el dispositivo: un reintento no lo duplica (la base lo rechaza por repetido). */
  eventId?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OUTCOMES = ["correct", "wrong", "gave_up", "known"];
const SKILLS: Skill[] = ["recognize", "write"];
const EXERCISE: Record<Skill, string> = { recognize: "card", write: "strokes" };
const int = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max ? (v as number) : null);

function validate(e: PracticeEventInput): string | null {
  if (!UUID.test(e.sessionId) || !UUID.test(e.senseId)) return "id";
  if (e.eventId !== undefined && !UUID.test(e.eventId)) return "id";
  if (e.at !== undefined && Number.isNaN(Date.parse(e.at))) return "fecha";
  if (e.skill !== undefined && !SKILLS.includes(e.skill)) return "habilidad";
  if (!OUTCOMES.includes(e.outcome)) return "outcome";
  if (e.rating !== null && ![1, 2, 3, 4].includes(e.rating)) return "rating";
  if (int(e.mistakes, 10_000) === null || int(e.activeMs, 86_400_000) === null) return "números";
  if (!Array.isArray(e.failedStrokes) || e.failedStrokes.length > 500 || e.failedStrokes.some((n) => int(n, 1000) === null)) return "trazos";
  return null;
}

async function userId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, id: (data?.claims.sub as string | undefined) ?? null };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Recalcula y guarda el estado de repaso de una palabra tras un evento. */
async function updateWordState(
  supabase: Supabase,
  studentId: string,
  senseId: string,
  skill: Skill,
  lastOutcome: string | null,
  compute: (prev: { stage: Stage; intervalDays: number; lastOutcome: string | null } | null) => SrsNext | null,
) {
  const { data: row } = await supabase
    .from("student_word_state")
    .select("stage, interval_days, last_outcome")
    .eq("student_id", studentId)
    .eq("sense_id", senseId)
    .eq("skill", skill)
    .maybeSingle();
  const next = compute(row ? { stage: row.stage as Stage, intervalDays: Number(row.interval_days), lastOutcome: (row.last_outcome as string | null) ?? null } : null);
  if (!next) return;
  const { error } = await supabase.from("student_word_state").upsert(
    {
      student_id: studentId,
      sense_id: senseId,
      skill,
      stage: next.stage,
      interval_days: next.intervalDays,
      due_at: next.dueAt?.toISOString() ?? null,
      // Mientras va por la escalera de «Ya la sé», la marca «known» se conserva.
      last_outcome: next.keepKnown ? "known" : lastOutcome,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id,sense_id,skill" },
  );
  if (error) console.error("Estado de repaso:", error.message);
}

/** Guarda un intento y actualiza la sesión de tiempo activo. Devuelve false si no hay sesión o falla. */
export async function recordPracticeEvent(e: PracticeEventInput): Promise<boolean> {
  const bad = validate(e);
  if (bad) return false;
  const { supabase, id } = await userId();
  if (!id) return false;

  const session = await supabase.from("student_sessions").upsert(
    { id: e.sessionId, student_id: id, ended_at: new Date().toISOString(), active_ms: e.activeMs },
    { onConflict: "id" },
  );
  if (session.error) {
    console.error("Sesión del alumno:", session.error.message);
    return false;
  }
  const { error } = await supabase.from("student_events").insert({
    ...(e.eventId ? { id: e.eventId } : {}),
    student_id: id,
    session_id: e.sessionId,
    sense_id: e.senseId,
    skill: e.skill ?? "write",
    exercise: EXERCISE[e.skill ?? "write"],
    outcome: e.outcome,
    rating: e.rating,
    mistakes: e.mistakes,
    strokes_total: int(e.strokesTotal, 5000),
    failed_strokes: e.failedStrokes,
    used_help: e.usedHelp,
    ms_to_first_action: int(e.msToFirstAction, 86_400_000),
    ms_total: int(e.msTotal, 86_400_000),
    ...(e.at ? { at: e.at } : {}),
  });
  // Ya estaba guardado (un reintento tras perder la respuesta): no se repite el repaso.
  if (error?.code === "23505" && e.eventId) return true;
  if (error) {
    console.error("Evento del alumno:", error.message);
    return false;
  }
  await updateWordState(supabase, id, e.senseId, e.skill ?? "write", e.outcome, (prev) => ((e.notReading === true || e.byEar === true) && e.outcome === "wrong" ? afterOtherMiss(prev, new Date()) : nextState(prev, e.outcome as SrsOutcome, e.rating, new Date())));
  return true;
}

/**
 * «Ya la sé» (sale de la cola diaria; vuelve a los 30 días, luego a los 60 más y
 * a la tercera se retira) o «no me la preguntes más» (fuera de la cola del
 * todo; ya no hay botón en el repaso, queda para quien lo use desde otro sitio).
 * Queda como evento y como marca; el estado de repaso se recalcula. `saved`: el id y la hora que le puso la
 * cola del dispositivo; un reintento con el mismo id no vuelve a subir la palabra de peldaño.
 */
export async function markKnown(senseId: string, kind: "known" | "dismissed", sessionId: string, skill: Skill = "write", saved?: { eventId: string; at: string }): Promise<boolean> {
  if (!UUID.test(senseId) || !UUID.test(sessionId) || !["known", "dismissed"].includes(kind) || !SKILLS.includes(skill)) return false;
  if (saved && (!UUID.test(saved.eventId) || Number.isNaN(Date.parse(saved.at)))) return false;
  const { supabase, id } = await userId();
  if (!id) return false;
  const session = await supabase.from("student_sessions").upsert({ id: sessionId, student_id: id }, { onConflict: "id", ignoreDuplicates: true });
  if (session.error) return false;
  const flag = await supabase.from("student_known_flags").upsert({ student_id: id, sense_id: senseId, kind }, { onConflict: "student_id,sense_id" });
  if (flag.error) {
    console.error("Marca del alumno:", flag.error.message);
    return false;
  }
  const ev = await supabase.from("student_events").insert({
    ...(saved ? { id: saved.eventId, at: saved.at } : {}),
    student_id: id, session_id: sessionId, sense_id: senseId, skill, exercise: EXERCISE[skill], outcome: "known",
  });
  if (saved && ev.error?.code === "23505") return true;
  if (ev.error) console.error("Evento «ya la sé»:", ev.error.message);
  if (kind === "known") {
    // «Ya la sé» vale para la habilidad que se estaba practicando.
    await updateWordState(supabase, id, senseId, skill, "known", (prev) => nextState(prev, "known", null, new Date()));
  } else {
    // «No me la preguntes más» saca la palabra de todos los ejercicios.
    for (const s of SKILLS) await updateWordState(supabase, id, senseId, s, null, (prev) => dismissedState(prev));
  }
  return true;
}

/**
 * Quita la marca y devuelve la palabra al repaso: sirve para «Ya la sé» (en la
 * escalera o retirada) y para «no me la preguntes». Solo toca las habilidades
 * que ya tenían estado, para no crear repasos de lo que nunca se practicó.
 */
export async function clearKnown(senseId: string): Promise<boolean> {
  if (!UUID.test(senseId)) return false;
  const { supabase, id } = await userId();
  if (!id) return false;
  const { data: rows } = await supabase.from("student_word_state").select("skill").eq("student_id", id).eq("sense_id", senseId);
  await supabase.from("student_known_flags").delete().eq("student_id", id).eq("sense_id", senseId);
  for (const r of rows ?? []) await updateWordState(supabase, id, senseId, r.skill as Skill, null, () => ({ stage: "fragile", intervalDays: 0, dueAt: new Date() }));
  return true;
}

export type LocalRecord = { senseId: string; rating: 1 | 2 | 3 | 4; mistakes: number; mode: "guide" | "free"; gaveUp: boolean; at: string };

/** Sube una sola vez lo que el alumno ya tenía guardado en el dispositivo. */
export async function importLocalProgress(records: LocalRecord[]): Promise<boolean> {
  const { supabase, id } = await userId();
  if (!id || !Array.isArray(records) || records.length > 2000) return false;
  const rows = records
    .filter((r) => UUID.test(r.senseId) && [1, 2, 3, 4].includes(r.rating) && int(r.mistakes, 10_000) !== null && !Number.isNaN(Date.parse(r.at)))
    .map((r) => ({
      student_id: id,
      sense_id: r.senseId,
      skill: "write",
      exercise: "strokes",
      outcome: r.gaveUp ? "gave_up" : r.rating >= 3 ? "correct" : "wrong",
      rating: r.rating,
      mistakes: r.mistakes,
      used_help: r.mode === "guide",
      at: new Date(r.at).toISOString(),
    }));
  if (!rows.length) return true;
  const { error } = await supabase.from("student_events").insert(rows);
  if (error) console.error("Importar avance:", error.message);
  return !error;
}

/** Marca o desmarca una palabra como favorita. Devuelve el estado final, o null si no hay sesión. */
export async function toggleBookmark(senseId: string): Promise<boolean | null> {
  if (!UUID.test(senseId)) return null;
  const { supabase, id } = await userId();
  if (!id) return null;
  const { data: existing } = await supabase.from("student_bookmarks").select("sense_id").eq("student_id", id).eq("sense_id", senseId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("student_bookmarks").delete().eq("student_id", id).eq("sense_id", senseId);
    return error ? null : false;
  }
  const { error } = await supabase.from("student_bookmarks").insert({ student_id: id, sense_id: senseId });
  return error ? null : true;
}

/** Marca o desmarca una frase como favorita. Devuelve el estado final, o null si no hay sesión. */
export async function toggleSentenceBookmark(sentenceId: string): Promise<boolean | null> {
  if (!UUID.test(sentenceId)) return null;
  const { supabase, id } = await userId();
  if (!id) return null;
  const { data: existing } = await supabase
    .from("student_sentence_bookmarks")
    .select("sentence_id")
    .eq("student_id", id)
    .eq("sentence_id", sentenceId)
    .maybeSingle();
  if (existing) {
    const { error } = await supabase.from("student_sentence_bookmarks").delete().eq("student_id", id).eq("sentence_id", sentenceId);
    return error ? null : false;
  }
  const { error } = await supabase.from("student_sentence_bookmarks").insert({ student_id: id, sentence_id: sentenceId });
  return error ? null : true;
}

const GOALS = [5, 10, 15, 20, 30, 45, 60];

/** Guarda la meta diaria en minutos activos. */
export async function setDailyGoal(minutes: number): Promise<boolean> {
  if (!GOALS.includes(minutes)) return false;
  const { supabase, id } = await userId();
  if (!id) return false;
  const { error } = await supabase
    .from("student_settings")
    .upsert({ student_id: id, daily_goal_minutes: minutes, updated_at: new Date().toISOString() });
  return !error;
}

/**
 * Suma tiempo activo a la sesión sin tocar ninguna palabra: lo usan los
 * ejercicios que no guardan avance por palabra (Tonos), para que cuenten en la
 * racha y la meta.
 */
export async function recordSessionTime(input: { sessionId: string; activeMs: number }): Promise<boolean> {
  if (!UUID.test(input.sessionId) || int(input.activeMs, 86_400_000) === null) return false;
  const { supabase, id } = await userId();
  if (!id) return false;
  const { error } = await supabase
    .from("student_sessions")
    .upsert({ id: input.sessionId, student_id: id, ended_at: new Date().toISOString(), active_ms: input.activeMs }, { onConflict: "id" });
  if (error) console.error("Sesión del alumno:", error.message);
  return !error;
}

/**
 * «Estudiar»: el alumno conoció la palabra (vio su ficha). No guarda un evento:
 * marca la palabra como vista en la habilidad de reconocer, lista para
 * repasarla ya, y suma su tiempo activo a la sesión (cuenta para la racha y la
 * meta). Si la palabra ya tenía estado, no lo toca.
 *
 * Con `recognized` (acertada en un ejercicio con opciones a la vista) la palabra vuelve
 * mañana en vez de ya mismo, y si estaba vencida también se pasa a mañana: así la práctica
 * siguiente trae otras. No sube el intervalo ni la etapa: dominar se gana con la tarjeta.
 */
export async function markStudied(input: { sessionId: string; senseId: string; activeMs: number; recognized?: boolean }): Promise<boolean> {
  if (!UUID.test(input.sessionId) || !UUID.test(input.senseId) || int(input.activeMs, 86_400_000) === null) return false;
  const { supabase, id } = await userId();
  if (!id) return false;
  const session = await supabase
    .from("student_sessions")
    .upsert({ id: input.sessionId, student_id: id, ended_at: new Date().toISOString(), active_ms: input.activeMs }, { onConflict: "id" });
  if (session.error) {
    console.error("Sesión del alumno:", session.error.message);
    return false;
  }
  const now = new Date();
  const dueAt = input.recognized === true ? new Date(now.getTime() + 24 * 3600 * 1000) : now;
  const { error } = await supabase.from("student_word_state").upsert(
    {
      student_id: id,
      sense_id: input.senseId,
      skill: "recognize",
      stage: "seen",
      interval_days: 0,
      due_at: dueAt.toISOString(),
      last_outcome: null,
      updated_at: now.toISOString(),
    },
    { onConflict: "student_id,sense_id,skill", ignoreDuplicates: true },
  );
  if (error) console.error("Estado de la palabra estudiada:", error.message);
  if (error || input.recognized !== true) return !error;
  // Solo lo vencido: si la tarjeta ya le dio una fecha posterior, un envío atrasado no la pisa.
  const moved = await supabase
    .from("student_word_state")
    .update({ due_at: dueAt.toISOString(), updated_at: now.toISOString() })
    .eq("student_id", id)
    .eq("sense_id", input.senseId)
    .eq("skill", "recognize")
    .neq("stage", "dismissed")
    .lte("due_at", now.toISOString());
  if (moved.error) console.error("Próximo repaso:", moved.error.message);
  return !moved.error;
}
