"use server";

import characters from "../../data/characters.json";
import {
  matchHeard,
  padWav,
  parseAssessment,
  parseRecognition,
  SAMPLE_RATE,
  SILENCE_RETRIES,
  SPEAK_ITEMS,
  type Assessment,
  type HeardMatch,
  type Recognition,
} from "@/lib/speaking-check";

// Piloto «Dilo en chino» (/lab/hablar): manda el mismo audio a Azure dos veces, en paralelo:
// reconocimiento libre (decide el acierto comparando pinyin; ver speaking-check.ts) y
// evaluación de pronunciación con texto de referencia (dato para el panel). En producción
// bastaría una. Si el libre vuelve vacío habiendo voz, se reintenta con más silencio alrededor
// (Azure falla así con palabras sueltas cortas; ver trimSilence): solo cuesta cuando pasa. La clave nunca sale del servidor. Para que la página pública no sirva de
// transcriptor gratis: solo acepta los textos del piloto, un audio de hasta 6 s y unos pocos
// intentos por minuto (límite en memoria, por instancia: basta para un piloto; el recurso de
// Azure es F0, que se corta solo al llegar a su cuota y no cobra).

const MAX_BYTES = 44 + SAMPLE_RATE * 2 * 6;
const PER_MINUTE = 20;
const recent: number[] = [];
const dict = characters as Record<string, { pinyin?: string[] }>;

export type PronunciationResult =
  | {
      ok: true;
      recognition: Recognition;
      match: HeardMatch | null;
      assessment: Assessment;
      raw: { free: unknown; reference: unknown };
      ms: number;
      /** Segundos de audio facturados en total (libre con sus reintentos, más la referencia). */
      seconds: number;
      /** Envíos del reconocimiento libre (1 si no hizo falta reintentar). */
      freeTries: number;
    }
  | { ok: false; error: string };

export async function assessPronunciation(form: FormData): Promise<PronunciationResult> {
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  if (!key || !region) return { ok: false, error: "Faltan AZURE_SPEECH_KEY o AZURE_SPEECH_REGION en el servidor." };

  const reference = form.get("reference");
  const audio = form.get("audio");
  const item = SPEAK_ITEMS.find((i) => i.hanzi === reference);
  if (!item) return { ok: false, error: "Texto no permitido." };
  if (!(audio instanceof Blob) || audio.size <= 44 || audio.size > MAX_BYTES) return { ok: false, error: "Audio vacío o demasiado largo." };

  const now = Date.now();
  while (recent.length && now - recent[0] > 60_000) recent.shift();
  if (recent.length >= PER_MINUTE) return { ok: false, error: "Demasiados intentos: espera un minuto." };
  recent.push(now);

  const body = new Uint8Array(await audio.arrayBuffer());
  const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`;
  const headers = {
    "Ocp-Apim-Subscription-Key": key,
    "Content-Type": `audio/wav; codecs=audio/pcm; samplerate=${SAMPLE_RATE}`,
    Accept: "application/json",
  };
  const config = { ReferenceText: item.hanzi, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: true };
  const call = async (wav: Uint8Array, extra: Record<string, string>) => {
    const res = await fetch(url, { method: "POST", headers: { ...headers, ...extra }, body: wav as BodyInit, cache: "no-store" });
    if (!res.ok) throw new Error(`Azure respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as unknown;
  };

  const started = Date.now();
  try {
    const secondsOf = (wav: Uint8Array) => (wav.length - 44) / (SAMPLE_RATE * 2);
    let billed = secondsOf(body);
    const freeWithRetries = async () => {
      let free: unknown = null;
      let tries = 0;
      for (const [lead, tail] of SILENCE_RETRIES) {
        const wav = padWav(body, lead, tail);
        tries++;
        billed += secondsOf(wav);
        free = await call(wav, {});
        if (parseRecognition(free).status !== "silence") break;
      }
      return { free, tries };
    };
    const [{ free, tries }, ref] = await Promise.all([
      freeWithRetries(),
      call(body, { "Pronunciation-Assessment": Buffer.from(JSON.stringify(config), "utf8").toString("base64") }),
    ]);
    const recognition = parseRecognition(free);
    return {
      ok: true,
      recognition,
      match: recognition.status === "ok" ? matchHeard(recognition.heard, item, (c) => dict[c]?.pinyin ?? []) : null,
      assessment: parseAssessment(ref),
      raw: { free, reference: ref },
      ms: Date.now() - started,
      seconds: billed,
      freeTries: tries,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
