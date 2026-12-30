"use server";

import { createHash } from "node:crypto";
import { getReadings } from "@/lib/correction-data";
import { DEEPSEEK_MODEL, deepseekJson } from "@/lib/deepseek";
import { costUsd } from "@/lib/grammar-ai";
import { sentencePinyin } from "@/lib/sentence-pinyin";
import { createClient } from "@/lib/supabase/server";
import { ATTEMPTS, cleanQuestion, EXPLAIN_ATTEMPTS, EXPLAIN_LABEL, explainMessages, parseAnswer, questionKey, questionMessages, questionProblem, type ParsedAnswer, type Attempts, type WordAnswer } from "@/lib/word-question";
import { wordByOrder } from "@/lib/word-question-data";

// «Preguntar en la ficha»: una duda sobre una palabra, respondida por DeepSeek. Orden: validar (se repite
// aquí, sin fiarse del navegador), sesión, caché compartido, reservar en el tope del día y recién entonces
// llamar. La pregunta se guarda con su respuesta, sin quién la hizo. Sin respuesta útil no se inventa una.

export type QuestionResult =
  | { kind: "answer"; text: string; sure: boolean; examples: { zh: string; es: string; pinyin: string }[] }
  | { kind: "off-topic" }
  | { kind: "invalid" }
  | { kind: "signin" }
  | { kind: "unavailable" };

/** Entrada de una llamada en el peor caso. Con las salidas de ATTEMPTS da la reserva de la migración 20261228030000. */
const WORST_PROMPT = 900;

const toResult = ({ text, sure, examples }: WordAnswer): QuestionResult => ({
  kind: "answer", text, sure,
  // El pinyin lo pone el código, con las lecturas del temario; la IA solo escribe hanzi.
  examples: examples.map((e) => ({ ...e, pinyin: sentencePinyin(e.zh, getReadings()) })),
});

export async function askAboutWord(order: number, question: string): Promise<QuestionResult> {
  if (!Number.isSafeInteger(order) || typeof question !== "string" || question.length > 1000 || questionProblem(question)) return { kind: "invalid" };
  const word = wordByOrder(order);
  if (!word) return { kind: "invalid" };
  // Si cambian las instrucciones o la ficha, las respuestas viejas dejan de usarse.
  return answerOnce(order, questionMessages(word, question), questionMessages(word, questionKey(question)), cleanQuestion(question), ATTEMPTS);
}

/** «Explicar»: la primera vez que alguien lo pide lo escribe la IA; para los demás sale guardado. */
export async function explainWord(order: number): Promise<QuestionResult> {
  const word = Number.isSafeInteger(order) ? wordByOrder(order) : undefined;
  if (!word) return { kind: "invalid" };
  const messages = explainMessages(word);
  return answerOnce(order, messages, messages, EXPLAIN_LABEL, EXPLAIN_ATTEMPTS);
}

type Messages = ReturnType<typeof questionMessages>;

/** `keyMessages`: lo que identifica la respuesta en el caché; `saved`: cómo se guarda la pregunta. */
async function answerOnce(order: number, messages: Messages, keyMessages: Messages, saved: string, attempts: Attempts): Promise<QuestionResult> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { kind: "signin" };

  const key = createHash("sha256").update(JSON.stringify([DEEPSEEK_MODEL, keyMessages])).digest("hex");
  const { data: hit, error: lookupError } = await supabase.rpc("word_question_lookup", { p_key: key });
  if (lookupError) {
    console.warn(`[preguntar] lookup: ${lookupError.code}`);
    return { kind: "unavailable" };
  }
  if (hit) return toResult(hit as WordAnswer);

  const secret = process.env.GRAMMAR_AI_SECRET;
  if (!secret || !process.env.DEEPSEEK_API_KEY) return { kind: "unavailable" };
  const { data: day, error } = await supabase.rpc("word_question_reserve");
  if (error) console.warn(`[preguntar] reserve: ${error.code}`);
  if (typeof day !== "string") return { kind: "unavailable" };

  let promptTokens = 0;
  let completionTokens = 0;
  let answered = false;
  let quick = false;
  let parsed: ParsedAnswer | null = null;
  for (const attempt of attempts) {
    const reply = await deepseekJson(messages, attempt);
    answered ||= reply !== null;
    // Una llamada perdida quizá se cobró: cuenta como el peor caso.
    promptTokens += reply?.promptTokens ?? WORST_PROMPT;
    completionTokens += reply?.completionTokens ?? attempt.maxTokens;
    parsed = reply && parseAnswer(reply.content);
    quick = !attempt.thinking;
    if (parsed) break;
  }
  if (quick && parsed?.kind === "answer") parsed.answer.sure = false;
  // Sin ninguna respuesta, la reserva se queda entera: es lo mismo que se ajustaría.
  if (answered) {
    const { error: settleError } = await supabase.rpc("word_question_settle", {
      p_secret: secret, p_day: day, p_prompt_tokens: promptTokens, p_completion_tokens: completionTokens, p_usd: costUsd(promptTokens, completionTokens),
      p_key: key, p_source_order: order, p_question: saved, p_answer: parsed?.kind === "answer" && !quick ? parsed.answer : null, p_model: DEEPSEEK_MODEL,
    });
    if (settleError) console.warn(`[preguntar] settle: ${settleError.code}`);
  }
  if (!parsed) return { kind: "unavailable" };
  return parsed.kind === "off-topic" ? { kind: "off-topic" } : toResult(parsed.answer);
}
