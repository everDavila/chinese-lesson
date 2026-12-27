"use server";

import { isClassMinutes, isStartLevel, type ClassMinutes, type StartLevel } from "@/lib/class-plan";
import { closingOf, getClass, getClassSettings, getTodayClass, loadBlock, planToday, type ClassClosing, type LoadedBlock, type StoredClass } from "@/lib/class-data";
import { createClient } from "@/lib/supabase/server";

// Acciones de «Clase de hoy» (piloto /lab/clase). El plan se arma y se guarda aquí: el navegador solo dice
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

/** Empieza la clase de hoy, o devuelve la que ya estaba abierta. null si no se pudo. */
export async function startClass(minutes: ClassMinutes): Promise<StoredClass | null> {
  if (!isClassMinutes(minutes)) return null;
  const { supabase, id } = await session();
  if (!id) return null;
  const open = await getTodayClass();
  if (open && !open.finished) return open;
  const { startLevel } = await getClassSettings();
  if (!startLevel) return null;
  const [plan] = await planToday(startLevel, [minutes]);
  if (!plan.blocks.length) return null;
  const { error } = await supabase.from("student_classes").insert({ minutes, plan });
  // 23505: se abrió a la vez en otra pestaña; se sigue con esa.
  if (error && error.code !== "23505") {
    console.error("Clase, empezar:", error.message);
    return null;
  }
  await supabase.from("student_settings").upsert({ student_id: id, class_minutes: minutes, updated_at: new Date().toISOString() });
  return getTodayClass();
}

/** El material de un bloque. null si la clase no es suya o no existe. */
export async function openBlock(classId: string, index: number): Promise<LoadedBlock | null> {
  if (!UUID.test(classId) || !Number.isInteger(index)) return null;
  const stored = await getClass(classId);
  return stored && loadBlock(stored, index);
}

/** Da por hecho el bloque `from` y suma el tiempo activo. Repetirla no avanza dos veces. */
export async function finishBlock(classId: string, from: number, activeMs: number): Promise<boolean> {
  if (!UUID.test(classId) || !Number.isInteger(from) || !Number.isInteger(activeMs) || activeMs < 0) return false;
  const stored = await getClass(classId);
  if (!stored) return false;
  if (stored.block > from) return true;
  if (stored.block < from || stored.finished) return false;
  const supabase = await createClient();
  const done = from + 1 >= stored.plan.blocks.length;
  const { error } = await supabase
    .from("student_classes")
    .update({ block: from + 1, active_ms: Math.min(86_400_000, stored.activeMs + activeMs), ...(done ? { finished_at: new Date().toISOString() } : {}) })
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
