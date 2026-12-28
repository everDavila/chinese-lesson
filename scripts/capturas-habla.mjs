// Recorre «Habla» (/lab/di-la-palabra) con un micrófono simulado que dice de verdad cada palabra (voz de Azure)
// y con el reconocimiento real. Comprueba: que se entienda, otra palabra, silencio, sin permiso, saltar, corte
// solo a los 6 s, que la voz propia suene y se borre, el final, el refuerzo, y que nada desborde ni dé error.
// Uso: node --env-file=<.env.local> scripts/capturas-habla.mjs [puerto] [carpeta-de-salida]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3078";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const { AZURE_SPEECH_KEY: KEY, AZURE_SPEECH_REGION: REGION } = process.env;
if (!KEY || !REGION) throw new Error("Faltan las variables de Azure.");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const say = async (text) => {
  const r = await fetch(`https://${REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm", "User-Agent": "pruebas" }, body: `<speak version="1.0" xml:lang="zh-CN"><voice name="zh-CN-YunxiNeural">${text}</voice></speak>` });
  if (!r.ok) throw new Error(`voz ${r.status}`);
  return Buffer.from(await r.arrayBuffer()).toString("base64");
};

async function run({ level, theme, width, full }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme });
  await context.addInitScript((t) => {
    localStorage.setItem("theme", t);
    window.robot = []; window.made = 0; window.freed = 0; window.live = 0; window.played = 0;
    const speak = speechSynthesis.speak.bind(speechSynthesis);
    speechSynthesis.speak = (u) => { window.robot.push(u.text); speak(u); };
    const make = URL.createObjectURL.bind(URL), free = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (b) => { window.made++; return make(b); };
    URL.revokeObjectURL = (u) => { window.freed++; free(u); };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { if (this.src.startsWith("blob:")) this.addEventListener("ended", () => window.played++); return play.call(this); };
    // El micrófono: reproduce window.voice, silencio si no hay, o niega el permiso.
    navigator.mediaDevices.getUserMedia = async () => {
      if (window.voice === "denied") throw new DOMException("no", "NotAllowedError");
      const ctx = new AudioContext(), dest = ctx.createMediaStreamDestination();
      if (window.voice) {
        const bytes = Uint8Array.from(atob(window.voice), (c) => c.charCodeAt(0));
        const src = ctx.createBufferSource(); src.buffer = await ctx.decodeAudioData(bytes.buffer); src.connect(dest); src.start(ctx.currentTime + 0.3);
        window.voiceMs = src.buffer.duration * 1000 + 500;
      } else window.voiceMs = 500;
      window.live++;
      const track = dest.stream.getTracks()[0], stop = track.stop.bind(track);
      track.stop = () => { window.live--; stop(); void ctx.close(); };
      return dest.stream;
    };
  }, theme);
  const page = await context.newPage();
  const tag = `habla-hsk${level}-${width}${theme === "dark" ? "-oscuro" : ""}`;
  const errors = [], audio = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && errors.push(m.text().slice(0, 300)));
  // La analítica de Vercel no existe en local.
  page.on("response", (r) => r.status() >= 400 && !r.url().includes("/_vercel/") && errors.push(`${r.status()} ${r.url()}`));
  page.on("response", (r) => r.url().includes("/audio/azure/") && audio.push(r.status()));
  const shot = (name) => page.screenshot({ path: `${out}/${tag}-${name}.png` });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag}: desborda en ${where}`);
  const record = async (voice, then) => {
    await page.evaluate((v) => { window.voice = v; }, voice);
    await page.getByRole("button", { name: /^(Grabar|Repetir)$/ }).click();
    await button("Terminar de grabar").waitFor();
    if (then) await then();
    await page.waitForTimeout(await page.evaluate(() => window.voiceMs));
    await button("Terminar de grabar").click();
  };
  const heard = () => page.locator("main h2").first();
  await page.goto(`http://localhost:${port}/es/lab/di-la-palabra?nivel=${level}`);
  await button("Grabar").waitFor();
  await page.waitForFunction(() => localStorage.getItem("renshi:audios-voz:v3"), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await shot("pregunta"); await fits("la pregunta");
  const total = full ? 10 : 2;
  const notUnderstood = [];
  for (let i = 0; i < total; i++) {
    await page.getByText(`${i + 1} / 10`).waitFor();
    const word = await page.locator("main p.font-hanzi").first().innerText();
    if (full && i === 0) {
      await page.evaluate(() => { window.voice = "denied"; }); await button("Grabar").click();
      check(await page.getByText("no dio permiso").waitFor({ timeout: 3000 }).then(() => true, () => false), `${tag}: sin permiso no avisa`);
      await record(null);
      check(await page.getByText("No te escuché").waitFor({ timeout: 5000 }).then(() => true, () => false), `${tag}: el silencio no avisa`);
      await shot("silencio");
    }
    if (full && i === 9) { await button("Ahora no puedo hablar: saltar").click(); break; }
    if (i === 1) {
      // Dice otra palabra; se repite bien después.
      await record(await say(word === "苹果" ? "电影" : "苹果"));
      await heard().waitFor({ timeout: 25000 });
      check((await heard().innerText()).startsWith("Se oyó"), `${tag}: otra palabra dio «${await heard().innerText()}»`);
      check(!(await button("Me salió igual").isVisible()), `${tag}: deja marcar igual otra palabra`);
      await shot("otra-palabra"); await fits("otra palabra");
      if (full) { await button("Reforzar luego").click(); continue; }
    }
    await record(await say(word), i === 0 ? () => shot("grabando") : undefined);
    await heard().waitFor({ timeout: 25000 });
    if (!(await heard().innerText()).startsWith("Se entendió")) { notUnderstood.push(`${word}: ${await heard().innerText()}`); await button("Reforzar luego").click(); continue; }
    if (i === 0) {
      await shot("se-entendio"); await fits("el resultado");
      await button("Una tras otra").click();
      await page.waitForFunction(() => window.played === 1, null, { timeout: 8000 }).catch(() => check(false, `${tag}: la voz propia no suena`));
      for (let k = 0; k < 40 && !audio.length; k++) await page.waitForTimeout(100);
      check(audio.length > 0, `${tag}: después no suena la referencia`);
    }
    await button("Me salió igual").click();
  }
  const mem = await page.evaluate(() => [window.made, window.freed, window.live, window.robot.length]);
  check(mem[0] === mem[1], `${tag}: quedan grabaciones sin borrar (${mem})`);
  check(mem[2] === 0, `${tag}: el micrófono sigue abierto (${mem})`);
  check(mem[3] === 0, `${tag}: sonó la voz del navegador`);
  if (full) {
    await page.getByText("¡Práctica completada!").waitFor();
    await page.waitForTimeout(400); await shot("final"); await fits("el final");
    check(await page.getByText("Saltaste 1 palabra.").isVisible(), `${tag}: no dice cuántas se saltaron`);
    check(await page.getByText(/^\d de 9 te salieron igual$/).isVisible(), `${tag}: cuenta la saltada`);
    await page.getByRole("button", { name: /^Reforzar \d/ }).click();
    check(await page.getByText("Palabras para reforzar").first().isVisible(), `${tag}: el refuerzo no abre`);
  } else {
    // Sin tocar «Terminar», se corta solo a los 6 s; aquí hablando nada.
    await page.evaluate(() => { window.voice = null; }); await button("Grabar").click();
    const t = Date.now(); await page.getByText("No te escuché").waitFor({ timeout: 9000 }).catch(() => {});
    check(Date.now() - t < 7500 && Date.now() - t > 4500, `${tag}: corta a los ${Date.now() - t} ms`);
  }
  console.log(tag, "· no entendidas:", notUnderstood.join(", ") || "ninguna", "· errores", errors.length, errors[0] ?? "");
  check(errors.length === 0, `${tag}: errores de consola`);
  await context.close();
}
await Promise.all([{ level: 1, theme: "light", width: 390, full: true }, { level: 2, theme: "dark", width: 390 }, { level: 3, theme: "light", width: 1366 }, { level: 3, theme: "dark", width: 360 }]
  .map((j) => run(j).catch((e) => check(false, `HSK ${j.level} ${j.width}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
