// Prueba de voces de Azure Speech: genera unos mp3 para escuchar y elegir.
// Uso: node --env-file=.env.local scripts/prueba-voces-azure.mjs
// Salida: audios-prueba/ (ignorada por git). No toca la app ni Supabase.
import { mkdir, writeFile } from "node:fs/promises";

const key = process.env.AZURE_SPEECH_KEY;
const region = process.env.AZURE_SPEECH_REGION;
if (!key || !region) {
  console.error("Faltan AZURE_SPEECH_KEY o AZURE_SPEECH_REGION en .env.local");
  process.exit(1);
}

const VOCES = [
  { id: "zh-CN-XiaoxiaoNeural", alias: "xiaoxiao-mujer" },
  { id: "zh-CN-YunxiNeural", alias: "yunxi-hombre" },
  { id: "zh-CN-XiaoyiNeural", alias: "xiaoyi-mujer" },
];
const TEXTOS = [
  { alias: "palabra", texto: "你好" },
  { alias: "frase", texto: "你好，我叫小明，我是学生。" },
  { alias: "tonos", texto: "妈，麻，马，骂" },
];

await mkdir("audios-prueba", { recursive: true });

for (const voz of VOCES) {
  for (const t of TEXTOS) {
    const ssml = `<speak version="1.0" xml:lang="zh-CN"><voice name="${voz.id}"><prosody rate="-10%">${t.texto}</prosody></voice></speak>`;
    const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "chinese-lesson-prueba",
      },
      body: ssml,
    });
    if (!res.ok) {
      console.error(`Falló ${voz.id}/${t.alias}: ${res.status} ${(await res.text()).slice(0, 150)}`);
      continue;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const archivo = `audios-prueba/${voz.alias}-${t.alias}.mp3`;
    await writeFile(archivo, buf);
    console.log(`OK ${archivo} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}
