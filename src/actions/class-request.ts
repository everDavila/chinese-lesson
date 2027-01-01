"use server";

import { getClassSettings } from "@/lib/class-data";
import { cleanRequest, type ClassChoice } from "@/lib/class-request";
import { parseChoice, requestMessages } from "@/lib/class-topics";
import { DEEPSEEK_MODEL, deepseekJson } from "@/lib/deepseek";
import { costUsd } from "@/lib/grammar-ai";
import { createClient } from "@/lib/supabase/server";

// «Pide tu clase»: DeepSeek elige uno de los temas que ya existen. Lo que pide el alumno no se guarda ni se escribe en
// los registros. Orden: validar, sesión, reservar en el tope del día y recién entonces llamar. Sin respuesta útil no se
// inventa un tema: la pantalla ofrece la lista.

export type RequestResult = { kind: "choice"; choice: ClassChoice } | { kind: "invalid" } | { kind: "signin" } | { kind: "unavailable" };

/** Lo que como mucho gasta una llamada. De aquí sale la reserva de la migración 20261231000000. */
const WORST = { prompt: 4000, completion: 250 };

export async function requestClass(input: string): Promise<RequestResult> {
  const request = typeof input === "string" && input.length <= 1000 ? cleanRequest(input) : null;
  if (!request) return { kind: "invalid" };
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { kind: "signin" };
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (!secret || !process.env.DEEPSEEK_API_KEY) return { kind: "unavailable" };
  const { startLevel } = await getClassSettings();

  const { data: day, error } = await supabase.rpc("class_request_reserve");
  if (error) console.warn(`[pide-tu-clase] reserve: ${error.code}`);
  if (typeof day !== "string") return { kind: "unavailable" };

  let promptTokens = 0;
  let completionTokens = 0;
  let lost = 0;
  let choice: ClassChoice | null = null;
  // Sin razonar: en el sondeo acertó lo mismo, tardó cuatro veces menos y no dejó respuestas vacías.
  for (let attempt = 0; attempt < 2 && !choice; attempt++) {
    const reply = await deepseekJson(requestMessages(request, startLevel ?? 1), { maxTokens: WORST.completion, timeoutMs: 6000 });
    if (!reply) {
      lost++;
      continue;
    }
    promptTokens += reply.promptTokens;
    completionTokens += reply.completionTokens;
    choice = parseChoice(reply.content);
  }
  // Una llamada perdida quizá se cobró: cuenta como el peor caso. Si no hubo ninguna respuesta, la reserva se queda entera.
  if (promptTokens > 0) {
    promptTokens += lost * WORST.prompt;
    completionTokens += lost * WORST.completion;
    const { error: settleError } = await supabase.rpc("class_request_settle", {
      p_secret: secret, p_day: day, p_prompt_tokens: promptTokens, p_completion_tokens: completionTokens, p_usd: costUsd(promptTokens, completionTokens),
    });
    if (settleError) console.warn(`[pide-tu-clase] settle ${DEEPSEEK_MODEL}: ${settleError.code}`);
  }
  return choice ? { kind: "choice", choice } : { kind: "unavailable" };
}
