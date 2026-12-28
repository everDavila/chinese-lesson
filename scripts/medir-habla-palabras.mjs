// ¿Entiende Azure las palabras de «Habla» bien dichas? Toma una muestra al azar de HSK 1–3, la dice con una voz
// de Azure y la juzga con la misma lógica que src/actions/speak-word.ts. No escribe nada.
// Uso: node --env-file=<.env.local> --experimental-strip-types scripts/medir-habla-palabras.mjs [cuántas] [voz] [semilla]
import { readFileSync } from "node:fs";
import { seededRng, shuffled } from "../src/lib/pairing.ts";
import { buildEntries } from "../src/lib/practice-sentences.ts";
import { heardTexts, judgeHeard, speakableWords } from "../src/lib/speak-word.ts";
import { encodeWav, padWav, parseRecognition, SILENCE_RETRIES, trimSilence } from "../src/lib/speaking-check.ts";
const [n = "90", voice = "zh-CN-YunxiNeural", seed = "7"] = process.argv.slice(2);
const { AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: REGION } = process.env;
const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const dict = json("data/characters.json");
const all = speakableWords(buildEntries([1, 2, 3].map((l) => ({ level: l, words: json(`contenido/hsk3-level${l}.json`).words, meanings: json(`contenido/significados-hsk${l}-sin-curar.json`).meanings, examples: json(`contenido/ejemplos-hsk${l}-curados-codex.json`).examples }))));
const words = shuffled(all, seededRng(Number(seed))).slice(0, Number(n));
const counts = {}, bad = []; let seconds = 0, i = 0;
await Promise.all([0, 1, 2].map(async () => {
  while (i < words.length) {
    const w = words[i++];
    const t = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-16khz-16bit-mono-pcm", "User-Agent": "medicion" }, body: `<speak version="1.0" xml:lang="zh-CN"><voice name="${voice}">${w.hanzi}</voice></speak>` });
    if (!t.ok) { counts[`voz ${t.status}`] = (counts[`voz ${t.status}`] ?? 0) + 1; await new Promise((z) => setTimeout(z, 3000)); continue; }
    const b = Buffer.from(await t.arrayBuffer());
    const wav = encodeWav(trimSilence(Float32Array.from({ length: (b.length - 44) >> 1 }, (_, k) => b.readInt16LE(44 + k * 2) / 32768)));
    let heard = { status: "silence" };
    for (const [a, z] of SILENCE_RETRIES) {
      const body = padWav(wav, a, z); seconds += (body.length - 44) / 32000;
      const r = await fetch(`https://${REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000" }, body });
      if (!r.ok) { heard = { status: `error ${r.status}` }; break; }
      const j = await r.json(); if (parseRecognition(j).status === "ok") { heard = judgeHeard(heardTexts(j), w, (c) => dict[c]?.pinyin ?? []); break; }
    }
    counts[heard.status] = (counts[heard.status] ?? 0) + 1;
    if (heard.status !== "understood") bad.push(`${w.hanzi} ${w.pinyin} → ${heard.hanzi ?? heard.status} ${heard.pinyin ?? ""}`);
  }
}));
console.log(`${all.length} palabras posibles · muestra ${words.length}`, counts, `${seconds.toFixed(0)} s de audio`); console.log(bad.join("\n"));
