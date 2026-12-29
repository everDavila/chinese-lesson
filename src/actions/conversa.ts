"use server";

import { synthesize } from "@/lib/azure-tts";
import { getReadings } from "@/lib/correction-data";
import {
  goalsMet,
  hintMessages,
  HINT_MAX,
  lineProblem,
  mine,
  MAX_TURNS,
  offLevel,
  parseHint,
  parseReview,
  parseTurn,
  repeatsLast,
  reviewMessages,
  turnMessages,
  validHistory,
  GAP,
  type Hint,
  type Line,
  type Turn,
} from "@/lib/conversa";
import { knownWords, sceneById } from "@/lib/conversa-data";
import { DEEPSEEK_MODEL, deepseekJson, type DeepseekReply } from "@/lib/deepseek";
import { cleanIntent, type Correction } from "@/lib/free-correction";
import { costUsd } from "@/lib/grammar-ai";
import { sentencePinyin } from "@/lib/sentence-pinyin";
import { createClient } from "@/lib/supabase/server";

// «Conversa» (BRIEF-CONVERSA.md): el turno de ella, la ayuda «¿Cómo lo digo?», la revisión final y la voz.
// La conversación no se guarda ni se escribe en los registros. Cada llamada a DeepSeek: validar (sin fiarse
// del navegador), sesión, reservar en el tope del día y recién entonces llamar. Sin respuesta útil de la IA
// no se inventa nada: el alumno ve «prueba de nuevo».

/** `limit`: se acabó el cupo del día (300 llamadas del alumno o USD 1 para todos). Reintentar no sirve hasta mañana. */
type Failure = { kind: "invalid" } | { kind: "signin" } | { kind: "unavailable" } | { kind: "limit" };

/** Lo que como mucho gasta una llamada de cada tipo; la reserva de la migración 20261228070000 es la mayor. */
const WORST = { turn: { prompt: 2800, completion: 500 }, hint: { prompt: 2000, completion: 300 }, review: { prompt: 3000, completion: 5000 } };

/** Sesión, reserva, la llamada y el ajuste del gasto. `run` recibe `call` y devuelve lo leído, o null. */
async function withBudget<T>(label: string, worst: { prompt: number; completion: number }, run: (call: (m: Parameters<typeof deepseekJson>[0], o?: Parameters<typeof deepseekJson>[1]) => Promise<DeepseekReply | null>) => Promise<T | null>): Promise<T | Failure> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { kind: "signin" };
  const secret = process.env.GRAMMAR_AI_SECRET;
  if (!secret || !process.env.DEEPSEEK_API_KEY) return { kind: "unavailable" };
  const { data: day, error } = await supabase.rpc("conversa_ai_reserve");
  if (error) console.warn(`[conversa] reserve: ${error.code}`);
  // Sin error y sin día, la reserva dijo que no: la sesión ya se comprobó, así que es el tope.
  if (typeof day !== "string") return error ? { kind: "unavailable" } : { kind: "limit" };

  let promptTokens = 0;
  let completionTokens = 0;
  let lost = 0;
  const call: Parameters<typeof run>[0] = async (messages, options) => {
    const reply = await deepseekJson(messages, options);
    if (reply) {
      promptTokens += reply.promptTokens;
      completionTokens += reply.completionTokens;
    } else lost++;
    return reply;
  };
  const result = await run(call);
  // Una llamada perdida quizá se cobró: cuenta como el peor caso. Si no hubo ninguna respuesta, la reserva se queda entera.
  if (promptTokens > 0) {
    promptTokens += lost * worst.prompt;
    completionTokens += lost * worst.completion;
    const { error: settleError } = await supabase.rpc("conversa_ai_settle", {
      p_secret: secret, p_day: day, p_prompt_tokens: promptTokens, p_completion_tokens: completionTokens, p_usd: costUsd(promptTokens, completionTokens),
    });
    if (settleError) console.warn(`[conversa] settle ${label} ${DEEPSEEK_MODEL}: ${settleError.code}`);
  }
  return result ?? { kind: "unavailable" };
}

async function signedIn() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims?.sub);
}

/** La voz de la frase de apertura. Solo con sesión y solo esa frase: no es un lector gratis. */
export async function openingAudio(sceneId: string): Promise<string | null> {
  const scene = sceneById(sceneId);
  if (!scene || !(await signedIn())) return null;
  return synthesize(scene.abre.zh);
}

/** Pinyin del molde (con ___ en el hueco) y del ejemplo, para la tarjeta de Xiaomo. */
export type ScaffoldPinyin = { frame: string; example: string };
export type TurnResult = { kind: "turn"; turn: Turn; pinyin: string; goals: string[]; audio: string | null; scaffoldPinyin: ScaffoldPinyin | null } | Failure;

export async function conversaTurn(sceneId: string, lines: Line[], before: string[]): Promise<TurnResult> {
  const scene = sceneById(sceneId);
  if (!scene || !validHistory(scene, lines) || lines.at(-1)?.who !== "yo" || mine(lines).length > MAX_TURNS || repeatsLast(lines.slice(0, -1), lines.at(-1)!.zh)) return { kind: "invalid" };
  const done = Array.isArray(before) ? before.filter((g): g is string => typeof g === "string") : [];
  const r = await withBudget("turno", WORST.turn, async (call) => {
    let note = "";
    let best: Turn | null = null;
    // Si habla por encima del nivel, se le pide una vez que lo diga más simple; si insiste, vale igual.
    for (let attempt = 0; attempt < 2; attempt++) {
      const reply = await call(turnMessages(scene, lines, note), { maxTokens: WORST.turn.completion, timeoutMs: 8000 });
      const turn = reply && parseTurn(reply.content, scene);
      if (!turn) continue;
      best = turn;
      const hard = offLevel(turn.zh, scene, knownWords());
      if (hard.length <= 1) break;
      note = `Tu respuesta anterior usaba palabras difíciles para este alumno (${hard.join("、")}). Dilo con palabras más fáciles.`;
    }
    return best;
  });
  if ("kind" in r) return r;
  const goals = goalsMet(scene, r.claimed, mine(lines), done);
  const audio = await synthesize(r.zh);
  const readings = getReadings();
  const scaffoldPinyin = r.scaffold && {
    // Cada trozo se lee como frase aparte: el de después del hueco no empieza con mayúscula.
    frame: r.scaffold.frame.split(GAP).map((p, i) => { const py = sentencePinyin(p, readings); return i ? py.charAt(0).toLowerCase() + py.slice(1) : py; }).join(" ___ ").trim(),
    example: sentencePinyin(r.scaffold.example, readings),
  };
  return { kind: "turn", turn: r, pinyin: sentencePinyin(r.zh, readings), goals, audio, scaffoldPinyin };
}

export type HintResult = { kind: "hint"; hint: Hint; pinyin: string } | Failure;

export async function conversaHint(sceneId: string, lines: Line[], want: string): Promise<HintResult> {
  const scene = sceneById(sceneId);
  if (!scene || !validHistory(scene, lines) || typeof want !== "string" || want.length > HINT_MAX * 2) return { kind: "invalid" };
  const clean = cleanIntent(want);
  if (!clean || clean.length > HINT_MAX) return { kind: "invalid" };
  const r = await withBudget("ayuda", WORST.hint, async (call) => {
    const reply = await call(hintMessages(scene, lines, clean), { maxTokens: WORST.hint.completion, timeoutMs: 8000 });
    return reply && parseHint(reply.content);
  });
  if ("kind" in r) return r;
  return { kind: "hint", hint: r, pinyin: sentencePinyin(r.zh, getReadings()) };
}

export type Reviewed = { correction: Correction | null; pinyin: string };
export type ReviewResult = { kind: "review"; lines: Reviewed[] } | Failure;

export async function conversaReview(sceneId: string, lines: Line[]): Promise<ReviewResult> {
  const scene = sceneById(sceneId);
  if (!scene || !validHistory(scene, lines)) return { kind: "invalid" };
  const said = mine(lines);
  if (!said.length || said.some((l) => lineProblem(l))) return { kind: "invalid" };
  const r = await withBudget("revision", WORST.review, async (call) => {
    // Razonando: sin razonar, «Corregir mi chino» se inventó reglas en el sondeo.
    const reply = await call(reviewMessages(scene, lines), { maxTokens: WORST.review.completion, timeoutMs: 40_000, thinking: true });
    return reply && parseReview(reply.content, said);
  });
  if ("kind" in r) return r;
  const readings = getReadings();
  return { kind: "review", lines: r.map((c, i) => ({ correction: c, pinyin: sentencePinyin(c?.corrected ?? said[i], readings) })) };
}
