"use server";

import data from "../../contenido/gramatica-hsk1-piloto.json" with { type: "json" };
import { DEEPSEEK_MODEL, deepseekJson } from "@/lib/deepseek";
import { composeVerdict, costUsd, grammarAiMessages, needsAi, parseJudgement, promptFingerprint, type AiVerdict } from "@/lib/grammar-ai";
import { flattenPoints, type GrammarItem, type GrammarPoint } from "@/lib/grammar-practice";
import { createClient } from "@/lib/supabase/server";

// Validación con IA de Gramática (BRIEF-GRAMATICA-IA.md). Orden: el código decide lo que puede
// (base y errores típicos: el cliente ya lo hizo y aquí se repite con la consigna del servidor,
// nunca con la que mande el navegador); después el caché compartido; solo si es una frase nueva
// se llama a DeepSeek (con un reintento) y se guarda para todos. Sin sesión no hay IA. Sin veredicto
// de la IA no se inventa uno: el cliente muestra «No pude revisarla ahora».

const ITEMS = new Map<string, GrammarItem>(
  flattenPoints(data.points as GrammarPoint[]).flatMap((it) => (it.prompt.id ? [[it.prompt.id, it] as const] : [])),
);

export type GrammarAiResult =
  | { kind: "verdict"; verdict: AiVerdict; explanation: string; suggested: string; reviewed: boolean }
  /** El código ya decide (coincide con la base o es un error típico) o la frase no es revisable. */
  | { kind: "skip" }
  | { kind: "signin" }
  | { kind: "unavailable" };

type Cached = { correct: boolean; same_meaning: boolean; explanation: string; suggested: string; status: string };

const toResult = (usesPattern: boolean, c: Cached): GrammarAiResult => ({
  kind: "verdict",
  verdict: composeVerdict(usesPattern, { correct: c.correct, sameMeaning: c.same_meaning }),
  explanation: c.explanation,
  suggested: c.suggested,
  reviewed: c.status === "confirmed" || c.status === "corrected",
});

export async function reviewGrammarAnswer(promptId: string, text: string): Promise<GrammarAiResult> {
  if (typeof promptId !== "string" || typeof text !== "string" || text.length > 200) return { kind: "skip" };
  const item = ITEMS.get(promptId);
  if (!item) return { kind: "skip" };
  const need = needsAi(text, item.prompt);
  if (!need) return { kind: "skip" };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { kind: "signin" };

  const hash = promptFingerprint(item);
  const key = { p_prompt: promptId, p_answer: need.answer, p_hash: hash };
  const { data: hit, error: lookupError } = await supabase.rpc("grammar_ai_lookup", key);
  if (lookupError) {
    console.warn(`[gramatica-ia] lookup: ${lookupError.code}`);
    return { kind: "unavailable" };
  }
  const cached = (hit as Cached[] | null)?.[0];
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (cached) {
    // «Vista» solo la cuenta el servidor (con su token): así nadie infla el orden de la revisión.
    if (secret) void supabase.rpc("grammar_ai_touch", { p_secret: secret, ...key }).then(({ error }) => error && console.warn(`[gramatica-ia] touch: ${error.code}`));
    return toResult(need.usesPattern, cached);
  }

  if (!secret || !process.env.DEEPSEEK_API_KEY) return { kind: "unavailable" };
  // Reserva el peor caso (dos llamadas) en el tope diario ANTES de llamar: ver la migración de ajustes.
  const { data: allowed } = await supabase.rpc("grammar_ai_reserve");
  if (allowed !== true) return { kind: "unavailable" };

  const messages = grammarAiMessages(item, need.answer, need.usesPattern);
  let promptTokens = 0;
  let completionTokens = 0;
  let judgement = null;
  // Un intento y un reintento: la mayoría de los fallos de red son de un instante.
  for (let attempt = 0; attempt < 2 && !judgement; attempt++) {
    const reply = await deepseekJson(messages);
    if (!reply) continue;
    promptTokens += reply.promptTokens;
    completionTokens += reply.completionTokens;
    judgement = parseJudgement(reply.content);
  }

  // El gasto real se anota siempre, también si la respuesta no sirvió (sin veredicto no se guarda nada en el caché).
  const { error: saveError } = await supabase.rpc("grammar_ai_save", {
    p_secret: secret,
    ...key,
    p_correct: judgement?.correct ?? null,
    p_same: judgement?.sameMeaning ?? null,
    p_explanation: judgement?.explanation ?? "",
    p_suggested: judgement?.suggested ?? "",
    p_model: DEEPSEEK_MODEL,
    p_prompt_tokens: promptTokens,
    p_completion_tokens: completionTokens,
    p_usd: costUsd(promptTokens, completionTokens),
  });
  // Si no se pudo guardar, el alumno igual recibe el veredicto; solo se pierde el caché.
  if (saveError) console.warn(`[gramatica-ia] save: ${saveError.code}`);
  if (!judgement) return { kind: "unavailable" };

  return toResult(need.usesPattern, {
    correct: judgement.correct,
    same_meaning: judgement.sameMeaning,
    explanation: judgement.explanation,
    suggested: judgement.suggested,
    status: "ai",
  });
}

/** «¿No estás de acuerdo?»: marca el veredicto para que el equipo lo revise. */
export async function disputeGrammarVerdict(promptId: string, text: string): Promise<boolean> {
  if (typeof promptId !== "string" || typeof text !== "string" || text.length > 200) return false;
  const item = ITEMS.get(promptId);
  if (!item) return false;
  const need = needsAi(text, item.prompt);
  if (!need) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("grammar_ai_dispute", { p_prompt: promptId, p_answer: need.answer, p_hash: promptFingerprint(item) });
  return !error;
}

/** Revisión del equipo (docente, revisor o admin): confirma o corrige un veredicto guardado. */
export async function reviewGrammarVerdict(
  id: number,
  verdict: { correct: boolean; sameMeaning: boolean; explanation: string; suggested: string },
): Promise<boolean> {
  const explanation = typeof verdict.explanation === "string" ? verdict.explanation.trim().slice(0, 600) : "";
  const suggested = typeof verdict.suggested === "string" ? verdict.suggested.trim().slice(0, 80) : "";
  if (!Number.isSafeInteger(id) || typeof verdict.correct !== "boolean" || typeof verdict.sameMeaning !== "boolean" || !explanation) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("grammar_ai_review", {
    p_id: id,
    p_correct: verdict.correct,
    p_same: verdict.sameMeaning,
    p_explanation: explanation,
    p_suggested: suggested,
  });
  if (error) console.warn(`[gramatica-ia] review: ${error.code}`);
  return !error;
}

/** El equipo borra una frase guardada (p. ej. si trae un dato personal). */
export async function deleteGrammarVerdict(id: number): Promise<boolean> {
  if (!Number.isSafeInteger(id)) return false;
  const supabase = await createClient();
  const { error } = await supabase.rpc("grammar_ai_delete", { p_id: id });
  if (error) console.warn(`[gramatica-ia] delete: ${error.code}`);
  return !error;
}
