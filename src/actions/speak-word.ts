"use server";

import characters from "../../data/characters.json";
import { getEntries } from "@/lib/practice-sentences-data";
import { heardTexts, judgeHeard, speakableWords, type Heard } from "@/lib/speak-word";
import { padWav, parseRecognition, SAMPLE_RATE, SILENCE_RETRIES } from "@/lib/speaking-check";

// «Habla» (/lab/di-la-palabra): manda el audio a Azure solo para reconocer lo dicho, sin evaluar la
// pronunciación (src/lib/speak-word.ts dice por qué). La página es pública, así que no puede servir de
// transcriptor gratis: solo palabras del temario, hasta 6 s y pocos intentos por minuto (en memoria, por
// instancia). El recurso de Azure es F0: se corta al llegar a su cuota y no cobra. No guarda ni registra nada.

const MAX_BYTES = 44 + SAMPLE_RATE * 2 * 6;
const PER_MINUTE = 40;
const recent: number[] = [];
const dict = characters as Record<string, { pinyin?: string[] }>;

export type HearResult = { ok: true; heard: Heard } | { ok: false; reason: "busy" | "unavailable" };

export async function hearWord(form: FormData): Promise<HearResult> {
  const unavailable = { ok: false, reason: "unavailable" } as const;
  const key = process.env.AZURE_SPEECH_KEY;
  const region = process.env.AZURE_SPEECH_REGION;
  const audio = form.get("audio");
  const word = speakableWords(getEntries()).find((w) => w.hanzi === form.get("word"));
  if (!key || !region || !word || !(audio instanceof Blob) || audio.size <= 44 || audio.size > MAX_BYTES) return unavailable;

  const now = Date.now();
  while (recent.length && now - recent[0] > 60_000) recent.shift();
  if (recent.length >= PER_MINUTE) return { ok: false, reason: "busy" };
  recent.push(now);

  const wav = new Uint8Array(await audio.arrayBuffer());
  try {
    // Si vuelve vacío habiendo voz, se reintenta con más silencio alrededor (ver trimSilence).
    for (const [lead, tail] of SILENCE_RETRIES) {
      const res = await fetch(`https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`, {
        method: "POST",
        headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": `audio/wav; codecs=audio/pcm; samplerate=${SAMPLE_RATE}`, Accept: "application/json" },
        body: padWav(wav, lead, tail) as BodyInit,
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 429) return { ok: false, reason: "busy" };
      if (!res.ok) return unavailable;
      const json: unknown = await res.json();
      const recognition = parseRecognition(json);
      if (recognition.status === "error") return unavailable;
      if (recognition.status === "ok") return { ok: true, heard: judgeHeard(heardTexts(json), word, (c) => dict[c]?.pinyin ?? []) };
    }
    return { ok: true, heard: { status: "silence" } };
  } catch {
    return unavailable;
  }
}
