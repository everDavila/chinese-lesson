"use server";

import { limaDay } from "@/lib/answer-memory";
import { isClassMinutes, isStartLevel, isUnsettled, planMinutes, type ClassMinutes, type ClassPlan, type StartLevel } from "@/lib/class-plan";
import { CHECK_EXERCISE, closingOf, getClass, getClassSettings, getTodayClass, loadBlock, planTopic, planToday, settledPlan, type ClassClosing, type LoadedBlock, type StoredClass } from "@/lib/class-data";
import { nextState } from "@/lib/srs";
import { createClient } from "@/lib/supabase/server";

// Acciones de «Clase de hoy» (Inicio, /estudiante/clase y el laboratorio). El plan se arma y se guarda aquí: el navegador solo dice
// cuántos minutos quiere y qué bloque terminó. RLS limita cada fila a la del propio alumno.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, id: (data?.claims.sub as string | undefined) ?? null };
}

/** Desde qué nivel empieza. Se puede cambiar cuando quiera; no marca ninguna palabra. */
export async function setStartLevel(level: StartLevel): Promise<boolean> {
  if (!isStartLevel(level)) return false;
  const { supabase, id } = await session();
  if (!id) return false;
  const { error } = await supabase.from("student_settings").upsert({ student_id: id, start_level: level, updated_at: new Date().toISOString() });
  if (error) console.error("Clase, nivel:", error.message);
  return !error;
}

/** Empieza la clase de hoy, o devuelve la que ya estaba abierta. null si no se pudo. `drafts`: ver planToday. */
export async function startClass(minutes: ClassMinutes, drafts = false): Promise<StoredClass | null> {
  if (!isClassMinutes(minutes)) return null;
  const { supabase, id } = await session();
  if (!id) return null;
  const open = await getTodayClass();
  if (open && !open.finished) return open;
  const { startLevel } = await getClassSettings();
  if (!startLevel) return null;
  const [plan] = await planToday(startLevel, [minutes], drafts === true);
  if (!plan.blocks.length) return null;
  return insertClass(supabase, id, minutes, plan);
}

/** Guarda la clase y la devuelve. Si se abrió otra a la vez, devuelve esa. */
async function insertClass(supabase: Awaited<ReturnType<typeof createClient>>, id: string, minutes: ClassMinutes, plan: ClassPlan): Promise<StoredClass | null> {
  const insert = () => supabase.from("student_classes").insert({ minutes, plan });
  let { error } = await insert();
  if (error?.code === "23505") {
    // Se abrió a la vez en otra pestaña: se sigue con esa. Si no se puede leer su plan, se cierra y va otra.
    const other = await getTodayClass();
    if (other) return other;
    await supabase.from("student_classes").update({ finished_at: new Date().toISOString() }).eq("day", limaDay(new Date().toISOString())).is("finished_at", null);
    ({ error } = await insert());
  }
  if (error) {
    console.error("Clase, empezar:", error.message);
    return null;
  }
  await supabase.from("student_settings").upsert({ student_id: id, class_minutes: minutes, updated_at: new Date().toISOString() });
  return getTodayClass();
}

export type TopicStart = { kind: "started" } | { kind: "open"; /** Minutos que le quedan. */ left: number } | { kind: "failed" };

/**
 * Empieza una clase sobre un tema («Pide tu clase»). Con otra a medias no hace nada y lo dice; con `replace`, la cierra
 * donde iba (lo hecho queda guardado) y abre esta.
 */
export async function startTopicClass(minutes: ClassMinutes, topicId: number, useful: string[], replace = false): Promise<TopicStart> {
  const failed = { kind: "failed" } as const;
  if (!isClassMinutes(minutes) || !Number.isInteger(topicId) || !Array.isArray(useful) || useful.length > 5 || !useful.every((w) => typeof w === "string" && w.length <= 8)) return failed;
  const { supabase, id } = await session();
  if (!id) return failed;
  const [stored, { startLevel }] = await Promise.all([getTodayClass(), getClassSettings()]);
  if (!startLevel) return failed;
  const open = stored && !stored.finished ? stored : null;
  if (open && replace !== true) return { kind: "open", left: planMinutes(open.plan, open.block) };
  const plan = await planTopic(startLevel, minutes, topicId, useful);
  if (!plan?.blocks.length) return failed;
  const setFinished = (at: string | null) => supabase.from("student_classes").update({ finished_at: at }).eq("id", (open as StoredClass).id);
  if (open) {
    const { error } = await setFinished(new Date().toISOString());
    if (error) return failed;
  }
  const cls = await insertClass(supabase, id, minutes, plan);
  // Si la nueva no se pudo guardar (tope del día, conexión), la que estaba a medias vuelve a quedar abierta.
  if (!cls || cls.id === open?.id) {
    if (open) await setFinished(null);
    return failed;
  }
  return { kind: "started" };
}

/** El material de un bloque. null si la clase no es suya o no existe. */
export async function openBlock(classId: string, index: number): Promise<LoadedBlock | null> {
  if (!UUID.test(classId) || !Number.isInteger(index)) return null;
  const stored = await getClass(classId);
  return stored && loadBlock(stored, index);
}

export type CheckAnswer = { id: string; hit: boolean; /** Tocó «No la sé». */ gaveUp?: boolean };

/**
 * Cierra «¿Ya las sabes?»: las que sabía quedan como «Ya la sé», las demás esperan a enseñarse, y el plan recibe sus
 * palabras nuevas. Una palabra sin respuesta cuenta como no sabida. Se puede repetir si se cortó a medias.
 */
export async function settleCheck(classId: string, answers: CheckAnswer[]): Promise<StoredClass | null> {
  if (!UUID.test(classId) || !Array.isArray(answers) || answers.length > 60) return null;
  const { supabase, id } = await session();
  if (!id) return null;
  const [stored, { startLevel }] = await Promise.all([getClass(classId), getClassSettings()]);
  if (!stored || stored.finished || !startLevel) return null;
  if (!isUnsettled(stored.plan)) return stored;
  const asked = stored.plan.blocks.find((b) => b.kind === "comprobar")?.senses ?? [];
  const given = new Map(answers.filter((a) => a && typeof a.id === "string").map((a) => [a.id, a]));
  const known = asked.filter((s) => given.get(s)?.hit === true);
  const fail = (what: string, message: string) => {
    console.error(`Clase, ${what}:`, message);
    return null;
  };

  if (known.length) {
    const now = new Date();
    // Repartidas entre 24 y 36 días, para que no vuelvan todas el mismo.
    const rows = known.map((sense_id) => {
      const next = nextState(null, "known", null, now);
      const spread = Math.round((Math.random() * 12 - 6) * 24 * 3600_000);
      return { student_id: id, sense_id, skill: "recognize", stage: next.stage, interval_days: next.intervalDays, due_at: next.dueAt && new Date(next.dueAt.getTime() + spread).toISOString(), last_outcome: "known", updated_at: now.toISOString() };
    });
    // Lo que ya tenía estado no se toca.
    const state = await supabase.from("student_word_state").upsert(rows, { onConflict: "student_id,sense_id,skill", ignoreDuplicates: true });
    if (state.error) return fail("ya sabidas", state.error.message);
    const flags = await supabase.from("student_known_flags").upsert(known.map((sense_id) => ({ student_id: id, sense_id, kind: "known" })), { onConflict: "student_id,sense_id", ignoreDuplicates: true });
    if (flags.error) return fail("marcas", flags.error.message);
  }

  const before = await supabase.from("student_answers").select("sense_id").eq("class_id", classId).eq("exercise", CHECK_EXERCISE);
  if (before.error) return fail("respuestas de antes", before.error.message);
  const done = new Set(before.data.map((r) => r.sense_id as string));
  const rows = asked.filter((s) => !done.has(s)).map((sense_id) => {
    const a = given.get(sense_id);
    return { exercise: CHECK_EXERCISE, sense_id, hit: a?.hit === true, error_kind: a?.hit === true ? null : a && !a.gaveUp ? "word" : "gave_up", class_id: classId };
  });
  if (rows.length) {
    const { error } = await supabase.from("student_answers").insert(rows);
    if (error) return fail("comprobar", error.message);
  }

  const { error } = await supabase.from("student_classes").update({ plan: await settledPlan(stored.plan, startLevel) }).eq("id", classId).is("finished_at", null);
  return error ? fail("completar el plan", error.message) : getClass(classId);
}

/** Suma tiempo activo al bloque `from` y, con `done`, lo da por hecho. Repetirla no avanza dos veces. */
export async function saveBlock(classId: string, from: number, activeMs: number, done: boolean): Promise<boolean> {
  if (!UUID.test(classId) || !Number.isInteger(from) || !Number.isInteger(activeMs) || activeMs < 0) return false;
  const stored = await getClass(classId);
  if (!stored) return false;
  if (stored.block > from) return true;
  if (stored.block < from || stored.finished) return false;
  const supabase = await createClient();
  const last = done && from + 1 >= stored.plan.blocks.length;
  const { error } = await supabase
    .from("student_classes")
    .update({ block: from + Number(done === true), active_ms: Math.min(86_400_000, stored.activeMs + activeMs), ...(last ? { finished_at: new Date().toISOString() } : {}) })
    .eq("id", classId)
    .eq("block", from);
  if (error) console.error("Clase, avanzar:", error.message);
  return !error;
}

export async function closeClass(classId: string): Promise<ClassClosing | null> {
  if (!UUID.test(classId)) return null;
  const stored = await getClass(classId);
  return stored?.finished ? closingOf(stored) : null;
}
