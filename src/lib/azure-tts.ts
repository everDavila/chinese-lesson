import "server-only";

import { VOZ_AUDIO } from "./speech";

// Voz de Xiaoxiao al vuelo, para frases que no existen antes (lo que dice la otra persona en «Conversa»).
// La misma voz y formato que los audios pregenerados (scripts/generar-audios-azure.mjs). La clave nunca sale
// del servidor. El recurso de Azure es F0: al llegar a la cuota se corta solo y no cobra.

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c] ?? c);

/** El mp3 como data URL, o null si falta la clave, se acaba el tiempo o Azure falla: la frase se lee igual. */
export async function synthesize(text: string, { timeoutMs = 5000 } = {}): Promise<string | null> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region || !text.trim()) return null;
  // Un poco más lento que lo normal: es para alguien que aprende.
  const ssml = `<speak version="1.0" xml:lang="zh-CN"><voice name="${VOZ_AUDIO}"><prosody rate="-10%">${esc(text)}</prosody></voice></speak>`;
  try {
    const r = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "renshi" },
      body: ssml,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!r.ok) {
      console.warn(`[tts] HTTP ${r.status}`);
      return null;
    }
    return `data:audio/mpeg;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}`;
  } catch (e) {
    console.warn(`[tts] ${e instanceof Error ? e.name : "error"}`);
    return null;
  }
}
