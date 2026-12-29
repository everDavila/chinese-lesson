import "server-only";

import type { PastReply } from "./reply-practice";
import { createClient } from "./supabase/server";

/** Lo que el alumno ya respondió en «Responde». Si no se puede leer, la tanda sale igual, en el orden del contenido. RLS limita las filas a las suyas. */
export async function getPastReplies(): Promise<PastReply[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("student_answers").select("item, hit, at").eq("exercise", "responde").order("at", { ascending: false }).limit(500);
  if (error) console.error("Respuestas de «Responde»:", error.message);
  return data ?? [];
}
