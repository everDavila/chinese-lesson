"use server";

import { normalizeReport } from "@/lib/content-report";
import { createClient } from "@/lib/supabase/server";

// «Reportar» en las prácticas: el alumno marca una pregunta que cree mal. Se valida aquí con la
// misma regla que en el navegador (src/lib/content-report.ts) y la base lo vuelve a exigir
// (20261227020000_reportes_de_contenido.sql): user_id lo pone la base, nunca el navegador, y el
// techo diario lo cuenta la política de inserción.

export type ReportResult = "ok" | "signin" | "limit" | "invalid" | "error";

export async function reportContent(input: unknown): Promise<ReportResult> {
  const report = normalizeReport(input);
  if (!report) return "invalid";
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return "signin";
  const { error } = await supabase.from("content_reports").insert({
    exercise: report.exercise,
    item_id: report.itemId,
    question: report.question,
    expected: report.expected,
    answer: report.answer,
    correct: report.correct,
    reason: report.reason,
    comment: report.comment,
  });
  if (!error) return "ok";
  // Con sesión y datos válidos, lo único que la política rechaza es el techo del día.
  if (error.code === "42501") return "limit";
  console.warn(`[reportes] insert: ${error.code}`);
  return "error";
}

/** El equipo (docente, revisor o admin) marca un reporte como resuelto. */
export async function resolveContentReport(id: number): Promise<boolean> {
  if (!Number.isSafeInteger(id) || id <= 0) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("content_report_resolve", { p_id: id });
  if (error) console.warn(`[reportes] resolve: ${error.code}`);
  return !error;
}
