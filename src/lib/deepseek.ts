import "server-only";

// Cliente mínimo de DeepSeek (API compatible con OpenAI). Solo corre en el servidor: la clave
// DEEPSEEK_API_KEY nunca va al navegador. Respuesta en JSON, sin razonamiento y temperatura 0:
// para corregir importa más la constancia que la creatividad (ver BRIEF-GRAMATICA-IA.md).

export const DEEPSEEK_MODEL = "deepseek-flash";

type Message = { role: "system" | "user"; content: string };
export type DeepseekReply = { content: string; promptTokens: number; completionTokens: number };

/** Una llamada con tiempo límite. Devuelve null ante cualquier fallo (red, tiempo, clave, saldo, forma). */
export async function deepseekJson(messages: Message[], { maxTokens = 400, timeoutMs = 4000 } = {}): Promise<DeepseekReply | null> {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: DEEPSEEK_MODEL,
        messages,
        max_tokens: maxTokens,
        temperature: 0,
        thinking: { type: "disabled" },
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!r.ok) {
      console.warn(`[deepseek] HTTP ${r.status}`);
      return null;
    }
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    const content = j.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;
    return { content, promptTokens: j.usage?.prompt_tokens ?? 0, completionTokens: j.usage?.completion_tokens ?? 0 };
  } catch (e) {
    console.warn(`[deepseek] ${e instanceof Error ? e.name : "error"}`);
    return null;
  }
}
