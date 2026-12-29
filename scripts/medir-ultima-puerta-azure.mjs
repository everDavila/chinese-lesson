// Medición para «La última puerta» (BRIEF-LA-ULTIMA-PUERTA.md, «Mejoras pendientes»): pasa palabras y
// frases candidatas, dichas por la voz de Xiaoxiao, por el mismo camino que la acción del servidor
// (recorte como el cliente, reconocimiento libre con sus reintentos por silencio y evaluación con
// referencia) y dice qué oyó Azure, si encaja por pinyin y la nota por sílaba.
//
//   node --experimental-strip-types --env-file=.env.local scripts/medir-ultima-puerta-azure.mjs
//   … --solo "四月|十月"     → solo esos textos (los errores de tono a propósito van como «卖东西>买东西»)
//
// Gasta del plan F0: por texto, 1 síntesis (o 2 con la variante lenta) y 2 o más reconocimientos.
// No guarda audio ni toca Supabase. Salida: una línea por texto en la consola y, con --json <archivo>, el detalle.
import { readFileSync, writeFileSync } from "node:fs";
import { classifyAttempt, heardForGame, phraseMisses } from "../src/lib/last-door.ts";
import { matchHeard, padWav, parseAssessment, parseRecognition, SILENCE_RETRIES, trimSilence, encodeWav } from "../src/lib/speaking-check.ts";

const key = process.env.AZURE_SPEECH_KEY;
const region = process.env.AZURE_SPEECH_REGION;
if (!key || !region) {
  console.error("Faltan AZURE_SPEECH_KEY o AZURE_SPEECH_REGION (usa --env-file=.env.local).");
  process.exit(1);
}
const args = process.argv.slice(2);
const opt = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const solo = opt("solo")?.split("|");
const jsonOut = opt("json");

const dict = JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8"));
const readingsOf = (c) => dict[c]?.pinyin ?? [];

// say: lo que dice Xiaoxiao; ref: lo esperado (si difiere, es un error de tono a propósito).
const CASES = [
  // Palabras: sustitutas de las sílabas sueltas.
  { kind: "palabra", say: "四月", pinyin: "sìyuè", slow: true },
  { kind: "palabra", say: "第四", pinyin: "dì-sì", slow: true },
  { kind: "palabra", say: "四十", pinyin: "sìshí", slow: true },
  { kind: "palabra", say: "十四", pinyin: "shísì", slow: true },
  { kind: "palabra", say: "十月", pinyin: "shíyuè", slow: true },
  { kind: "palabra", say: "十块", pinyin: "shí kuài", slow: true },
  { kind: "palabra", say: "买东西", pinyin: "mǎi dōngxi", slow: true },
  { kind: "palabra", say: "卖东西", pinyin: "mài dōngxi", slow: true },
  { kind: "palabra", say: "喝茶", pinyin: "hē chá", slow: true },
  { kind: "palabra", say: "红茶", pinyin: "hóngchá", slow: true },
  { kind: "palabra", say: "看书", pinyin: "kàn shū", slow: true },
  // Frases para avanzado (3 a 5 hanzi), sin cambios de tono que confundan la comparación.
  { kind: "frase", say: "我喝茶", pinyin: "wǒ hē chá" },
  { kind: "frase", say: "我看书", pinyin: "wǒ kàn shū" },
  { kind: "frase", say: "我去图书馆", pinyin: "wǒ qù túshūguǎn" },
  { kind: "frase", say: "他卖东西", pinyin: "tā mài dōngxi" },
  { kind: "frase", say: "谢谢老师", pinyin: "xièxie lǎoshī" },
  { kind: "frase", say: "我的朋友", pinyin: "wǒ de péngyou" },
  { kind: "frase", say: "我买东西", pinyin: "wǒ mǎi dōngxi" },
  // Errores de tono a propósito: ¿Azure dice qué sílaba falló?
  { kind: "tono", say: "卖东西", ref: "买东西", key: "卖东西>买东西", pinyin: "mǎi dōngxi" },
  { kind: "tono", say: "他买东西", ref: "他卖东西", pinyin: "tā mài dōngxi" },
  { kind: "tono", say: "我去土书馆", ref: "我去图书馆", pinyin: "wǒ qù túshūguǎn" },
  { kind: "tono", say: "我起土书馆", ref: "我去图书馆", pinyin: "wǒ qù túshūguǎn" },
  { kind: "tono", say: "我砍树", ref: "我看书", pinyin: "wǒ kàn shū" },
];

const calls = { tts: 0, stt: 0, seconds: 0, rejected429: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// F0 admite unas 20 peticiones por minuto: ante un 429 (o un 401 pasajero, visto al apurar) se espera y se reintenta.
async function polite(doFetch) {
  for (let i = 0; ; i++) {
    const res = await doFetch();
    if ((res.status !== 429 && res.status !== 401) || i >= 3) return res;
    calls.rejected429++;
    await sleep(20_000);
  }
}

async function tts(text, rate) {
  calls.tts++;
  const ssml = `<speak version="1.0" xml:lang="zh-CN"><voice name="zh-CN-XiaoxiaoNeural"><prosody rate="${rate}">${text}</prosody></voice></speak>`;
  const res = await polite(() => fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "riff-16khz-16bit-mono-pcm",
      "User-Agent": "renshi-medicion",
    },
    body: ssml,
  }));
  if (!res.ok) throw new Error(`TTS ${res.status}`);
  const wav = new Uint8Array(await res.arrayBuffer());
  // PCM 16 bits → float, recorte como el cliente (0,25 s delante, 0,3 s detrás) y WAV de nuevo.
  const view = new DataView(wav.buffer, wav.byteOffset + 44);
  const pcm = new Float32Array((wav.length - 44) / 2);
  for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(i * 2, true) / 0x8000;
  return encodeWav(trimSilence(pcm, 16000, 0.25, 0.3));
}

const url = `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`;
async function stt(wav, extra = {}) {
  calls.stt++;
  calls.seconds += (wav.length - 44) / 32000;
  const res = await polite(() => fetch(url, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": key, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000", Accept: "application/json", ...extra },
    body: wav,
  }));
  if (!res.ok) throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 120)}`);
  return res.json();
}

async function free(wav) {
  let json;
  let tries = 0;
  for (const [lead, tail] of SILENCE_RETRIES) {
    tries++;
    json = await stt(padWav(wav, lead, tail));
    if (parseRecognition(json).status !== "silence") break;
  }
  return { json, tries };
}

async function reference(wav, text) {
  const config = { ReferenceText: text, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: true };
  return stt(wav, { "Pronunciation-Assessment": Buffer.from(JSON.stringify(config), "utf8").toString("base64") });
}

const rows = [];
for (const c of CASES.filter((x) => !solo || solo.includes(x.key ?? x.say))) {
  if (rows.length) await sleep(4000);
  const ref = c.ref ?? c.say;
  const item = { hanzi: ref, pinyin: c.pinyin };
  const wav = await tts(c.say, "-10%");
  const [{ json: fj, tries }, rj] = await Promise.all([free(wav), reference(wav, ref)]);
  const rec = parseRecognition(fj);
  const heard = rec.status === "ok" ? rec.heard : `(${rec.status})`;
  const lexical = fj?.NBest?.[0]?.Lexical ?? "";
  const match = rec.status === "ok" ? matchHeard(heardForGame(rec.heard, ref), item, readingsOf) : null;
  const assessment = parseAssessment(rj);
  const sylls = assessment.status === "ok" ? assessment.words.flatMap((w) => w.syllables.map((s) => `${s.syllable} ${Math.round(s.accuracy)}`)) : [];
  const misses = match ? phraseMisses(match, item) : null;
  const reading = { recognition: rec, match, assessment };
  let slowHeard = "";
  if (c.slow) {
    const slow = await tts(c.say, "-30%");
    const { json } = await free(slow);
    const r = parseRecognition(json);
    slowHeard = r.status === "ok" ? r.heard : `(${r.status})`;
  }
  rows.push({
    kind: c.kind,
    say: c.say,
    ref,
    heard,
    lexical,
    slowHeard,
    ok: match?.ok ?? false,
    toneOnly: match?.toneOnly ?? false,
    misses,
    avanzado: classifyAttempt(reading, "avanzado", false, ref, undefined, c.kind === "frase" || c.kind === "tono" ? c.pinyin : undefined),
    accuracy: assessment.status === "ok" ? Math.round(assessment.accuracy) : null,
    sylls,
    freeTries: tries,
  });
  const r = rows.at(-1);
  console.log(
    `${r.kind.padEnd(7)} ${r.say}${c.ref ? ` (ref ${ref})` : ""} → ${r.heard}${r.slowHeard ? ` / lento: ${r.slowHeard}` : ""} · léxico «${r.lexical}» · ${r.ok ? "encaja" : r.toneOnly ? "solo tono" : "no"}` +
      `${misses ? ` · tono [${misses.tone}] otra [${misses.other}]` : ""} · avanzado: ${r.avanzado} · ref ${r.accuracy} (${r.sylls.join(", ")})${tries > 1 ? ` · ${tries} envíos` : ""}`,
  );
}
console.log(`\nLlamadas: ${calls.tts} síntesis, ${calls.stt} reconocimientos (${calls.seconds.toFixed(1)} s de audio).`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ calls, rows }, null, 2) + "\n");
