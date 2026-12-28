"use server";

import { getReadings } from "@/lib/correction-data";
import { DEEPSEEK_MODEL, deepseekJson } from "@/lib/deepseek";
import { cleanIntent, correctionMessages, parseCorrection, sentenceProblem, type Correction } from "@/lib/free-correction";
import { costUsd } from "@/lib/grammar-ai";
import { sentencePinyin } from "@/lib/sentence-pinyin";
import { createClient } from "@/lib/supabase/server";

// «Corregir mi chino»: revisa con DeepSeek una frase libre del alumno. La frase y lo que quiso decir no
// se guardan ni se escriben en los registros. Orden: validar (se repite aquí, sin fiarse del
// navegador), sesión, reservar en el tope del día y recién entonces llamar. Sin respuesta útil de la IA
// no se inventa un veredicto.

export type CorrectionResult =
  | { kind: "verdict"; correction: Correction; pinyin: string }
  /** La frase no se puede revisar tal como está (el navegador ya lo dice antes de llamar). */
  | { kind: "invalid" }
  | { kind: "signin" }
  | { kind: "unavailable" };

/** Lo que como mucho gasta una llamada. De aquí sale la reserva de la migración 20261227050000. */
const WORST = { prompt: 1200, completion: 1500 };
const RETRY_WITHIN_MS = 5000;

const isHanzi = (w: unknown): w is string => typeof w === "string" && /^\p{Script=Han}{1,6}$/u.test(w);

export async function correctSentence(sentence: string, words: string[], intent: string): Promise<CorrectionResult> {
  if (typeof sentence !== "string" || typeof intent !== "string" || sentence.length > 100 || intent.length > 300) return { kind: "invalid" };
  if (!Array.isArray(words) || words.length < 1 || words.length > 2 || !words.every(isHanzi)) return { kind: "invalid" };
  const asked = words.map((hanzi) => ({ hanzi }));
  const meaning = cleanIntent(intent);
  if (meaning === null || sentenceProblem(sentence, asked)) return { kind: "invalid" };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { kind: "signin" };
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (!secret || !process.env.DEEPSEEK_API_KEY) return { kind: "unavailable" };

  const { data: day, error } = await supabase.rpc("correction_ai_reserve");
  if (error) console.warn(`[corregir] reserve: ${error.code}`);
  if (typeof day !== "string") return { kind: "unavailable" };

  const messages = correctionMessages(sentence.trim(), asked, meaning);
  let promptTokens = 0;
  let completionTokens = 0;
  let correction: Correction | null = null;
  const start = Date.now();
  let lost = 0;
  for (let attempt = 0; attempt < 2 && !correction; attempt++) {
    // Un segundo intento solo si el primero falló pronto: nadie espera 20 segundos.
    if (Date.now() - start > RETRY_WITHIN_MS) break;
    // Razonando: sin razonar se inventó reglas en el sondeo (BRIEF-CORREGIR-MI-CHINO.md).
    const reply = await deepseekJson(messages, { maxTokens: WORST.completion, timeoutMs: 10_000, thinking: true });
    if (!reply) {
      lost++;
      continue;
    }
    promptTokens += reply.promptTokens;
    completionTokens += reply.completionTokens;
    correction = parseCorrection(reply.content, sentence);
  }
  // Una llamada perdida quizá se cobró: cuenta como el peor caso. Si no hubo ninguna respuesta, la reserva se queda entera.
  if (promptTokens > 0) {
    promptTokens += lost * WORST.prompt;
    completionTokens += lost * WORST.completion;
    const { error: settleError } = await supabase.rpc("correction_ai_settle", {
      p_secret: secret, p_day: day, p_prompt_tokens: promptTokens, p_completion_tokens: completionTokens, p_usd: costUsd(promptTokens, completionTokens),
    });
    if (settleError) console.warn(`[corregir] settle ${DEEPSEEK_MODEL}: ${settleError.code}`);
  }
  if (!correction) return { kind: "unavailable" };
  return { kind: "verdict", correction, pinyin: sentencePinyin(correction.corrected, getReadings()) };
}
