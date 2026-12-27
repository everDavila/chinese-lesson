"use server";

import { toAnswerRow, type AnswerInput } from "@/lib/answer-memory";
import { createClient } from "@/lib/supabase/server";

/**
 * Guarda una respuesta en la memoria del alumno (student_answers). No toca el repaso espaciado ni el
 * tiempo. Devuelve true también cuando no hay nada que reintentar (ya estaba guardada, o no hay
 * sesión): la cola del dispositivo solo repite lo que puede salir bien después.
 */
export async function recordAnswer(input: AnswerInput, id: string, at: string): Promise<boolean> {
  const row = toAnswerRow(input, id, at, new Date());
  if (!row) return true;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) return true;
  const { error } = await supabase.from("student_answers").insert(row);
  if (!error || error.code === "23505") return true;
  console.error("Memoria de respuestas:", error.message);
  return false;
}
