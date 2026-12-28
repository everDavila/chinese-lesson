// ¿Azure atrapa un tono mal dicho en palabras de dos sílabas? (ejercicio «Habla», riesgo H3 del brief)
// Pide a Azure TTS cada palabra bien dicha, con el primer tono cambiado y con el segundo cambiado
// (<phoneme alphabet="sapi">), y manda cada audio al reconocimiento libre y a la evaluación con
// referencia, igual que src/actions/pronunciation.ts. No escribe en ninguna base; guarda los WAV y
// el JSON crudo en la carpeta indicada.
// Uso: node --env-file=<.env.local> --experimental-strip-types scripts/medir-habla-azure.mjs <carpeta>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { splitPinyin, toneless, toneOf } from "../src/lib/pinyin.ts";
import { encodeWav, matchHeard, padWav, parseAssessment, parseRecognition, SILENCE_RETRIES, trimSilence } from "../src/lib/speaking-check.ts";

const out = process.argv[2];
const { AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: REGION } = process.env;
if (!out || !KEY || !REGION) throw new Error("Falta la carpeta o las variables de Azure.");
mkdirSync(out, { recursive: true });
const dict = JSON.parse(readFileSync(new URL("../data/characters.json", import.meta.url), "utf8"));
const WORDS = "朋友 péngyou|老师 lǎoshī|中国 Zhōngguó|学生 xuésheng|今天 jīntiān|昨天 zuótiān|工作 gōngzuò|学习 xuéxí|米饭 mǐfàn|电影 diànyǐng|飞机 fēijī|医院 yīyuàn|苹果 píngguǒ|汉字 hànzì|时间 shíjiān|喜欢 xǐhuan"
  .split("|").map((x) => ({ hanzi: x.split(" ")[0], pinyin: x.split(" ")[1] }));
// --voces a,b: otras voces. --solo-voz: guarda los WAV y no llama al reconocimiento.
const opt = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const VOICES = opt("--voces")?.split(",") ?? ["zh-CN-XiaoxiaoNeural", "zh-CN-YunxiNeural"];
// Confusiones típicas (1↔4, 2↔3), sin crear dos terceros tonos seguidos (la voz los cambiaría sola).
const swap = (t, other) => ({ 1: 4, 4: 1, 3: 2, 2: other === 3 ? 4 : 3 })[t];
const cases = [];
for (const w of WORDS) {
  const sy = splitPinyin(w.pinyin), t = sy.map(toneOf), base = sy.map(toneless);
  cases.push({ ...w, variant: "bien", base, tones: t });
  t.forEach((x, i) => { if (x !== 5) cases.push({ ...w, variant: `mal${i + 1}`, base, tones: t.map((y, j) => (j === i ? swap(y, t[1 - i]) : y)) }); });
}

async function tts(voice, list) {
  const body = list.map((c) => `<phoneme alphabet="sapi" ph="${c.base.map((b, i) => `${b} ${c.tones[i]}`).join(" - ")}">${c.hanzi}</phoneme><break time="1500ms"/>`).join("");
  const r = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-16khz-16bit-mono-pcm", "User-Agent": "medicion" }, body: `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-CN"><voice name="${voice}">${body}</voice></speak>` });
  if (!r.ok) throw new Error(`TTS ${r.status} ${(await r.text()).slice(0, 200)}`);
  const b = Buffer.from(await r.arrayBuffer());
  const pcm = Float32Array.from({ length: (b.length - 44) >> 1 }, (_, i) => b.readInt16LE(44 + i * 2) / 32768);
  // Separa por los silencios de 1,5 s.
  const win = 320, loud = [];
  for (let i = 0; i + win <= pcm.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += pcm[j] ** 2; loud.push(Math.sqrt(s / win) > 0.004); }
  const parts = []; let a = -1, quiet = 0;
  loud.forEach((l, i) => { if (l) { if (a < 0) a = i; quiet = 0; } else if (a >= 0 && ++quiet === 40) { parts.push(pcm.slice(Math.max(0, a * win - 1600), (i - 30) * win)); a = -1; quiet = 0; } });
  if (a >= 0) parts.push(pcm.slice(Math.max(0, a * win - 1600)));
  if (parts.length !== list.length) throw new Error(`${voice}: ${parts.length} trozos para ${list.length} palabras`);
  return parts;
}

const url = `https://${REGION}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=zh-CN&format=detailed`;
async function stt(wav, extra = {}) {
  for (let k = 0; ; k++) {
    const r = await fetch(url, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000", Accept: "application/json", ...extra }, body: wav });
    if (r.ok) return r.json();
    if (r.status !== 429 || k > 5) throw new Error(`STT ${r.status}`);
    await new Promise((z) => setTimeout(z, 1500 * (k + 1)));
  }
}

const jobs = [];
for (const voice of VOICES) for (let i = 0; i < cases.length; i += 16) {
  const list = cases.slice(i, i + 16);
  (await tts(voice, list)).forEach((pcm, j) => jobs.push({ ...list[j], voice, wav: encodeWav(trimSilence(pcm)) }));
}
const nameOf = (j) => `${j.voice.slice(6, -6)}-${j.base.join("")}-${j.variant}`;
if (process.argv.includes("--solo-voz")) { for (const j of jobs) writeFileSync(join(out, `${nameOf(j)}.wav`), j.wav); console.log(`${jobs.length} audios`); process.exit(0); }
let seconds = 0, next = 0;
const results = [];
await Promise.all([0, 1].map(async () => {
  while (next < jobs.length) {
    const j = jobs[next++], name = nameOf(j);
    writeFileSync(join(out, `${name}.wav`), j.wav);
    let free;
    for (const [a, b] of SILENCE_RETRIES) { const w = padWav(j.wav, a, b); seconds += (w.length - 44) / 32000; free = await stt(w); if (parseRecognition(free).status !== "silence") break; }
    const cfg = { ReferenceText: j.hanzi, GradingSystem: "HundredMark", Granularity: "Phoneme", Dimension: "Comprehensive", EnableMiscue: true, NBestPhonemeCount: 5 };
    seconds += (j.wav.length - 44) / 32000;
    const ref = await stt(j.wav, { "Pronunciation-Assessment": Buffer.from(JSON.stringify(cfg)).toString("base64") });
    const rec = parseRecognition(free), as = parseAssessment(ref);
    const m = rec.status === "ok" ? matchHeard(rec.heard, j, (c) => dict[c]?.pinyin ?? []) : null;
    results.push({ name, hanzi: j.hanzi, voice: j.voice, variant: j.variant, tones: j.tones.join(""), heard: rec.status === "ok" ? rec.heard : rec.status, verdict: !m ? "vacío" : m.ok ? "acierto" : m.toneOnly ? "tono" : "otra", acc: as.status === "ok" ? as.accuracy : null, phonemes: as.status === "ok" ? as.words.flatMap((w) => w.phonemes) : [], raw: { free, ref } });
  }
}));
results.sort((a, b) => a.name.localeCompare(b.name));
writeFileSync(join(out, "resultados.json"), JSON.stringify(results, null, 1));
for (const r of results) console.log(r.name.padEnd(26), r.tones, r.heard.padEnd(8), r.verdict.padEnd(8), String(r.acc).padEnd(5), r.phonemes.map((p) => `${p.phoneme}=${p.accuracy}`).join(" "));
for (const v of ["bien", "mal1", "mal2"]) { const g = results.filter((r) => r.variant === v), n = (k) => g.filter((r) => r.verdict === k).length; console.log(`${v}: ${g.length} · acierto ${n("acierto")} · tono ${n("tono")} · otra ${n("otra")} · vacío ${n("vacío")}`); }
console.log(`${seconds.toFixed(0)} s de audio enviados a Azure`);
