// Cazador de tonos: cuándo arranca el reloj respecto al audio. Simula la síntesis de voz
// (Chromium sin interfaz no trae voces) y cuenta los osciladores del sonido de práctica.
// Uso: node scripts/prueba-cazador-tonos-audio.mjs [puerto]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const browser = await chromium.launch();
let fallos = 0;

async function abrir({ voz, termina }) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([voz, termina]) => {
    localStorage.setItem("theme", "dark");
    const synth = window.speechSynthesis;
    let actual = null;
    // La «voz» simulada no es una SpeechSynthesisVoice real: sin esto Chromium lanza al asignarla.
    Object.defineProperty(SpeechSynthesisUtterance.prototype, "voice", { get: () => null, set() {} });
    synth.getVoices = () => (voz ? [{ lang: "zh-CN", name: "simulada" }] : []);
    // «termina» ms después de empezar (null: el navegador nunca avisa). cancel() avisa con onerror, como los navegadores reales.
    synth.speak = (u) => {
      actual = u;
      window.__hablado = (window.__hablado ?? 0) + 1;
      if (termina != null) setTimeout(() => { if (actual === u) { actual = null; u.onend?.(); } }, termina);
    };
    synth.cancel = () => { if (actual) { const u = actual; actual = null; setTimeout(() => u.onerror?.(), 0); } };
    const AC = window.AudioContext;
    if (AC) {
      const crear = AC.prototype.createOscillator;
      AC.prototype.createOscillator = function () { window.__osc = (window.__osc ?? 0) + 1; return crear.call(this); };
    }
  }, [voz, termina]);
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/lab/cazador-tonos`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  return page;
}

const escuchando = (page) => page.getByText(/después de escuchar/).count().then((n) => n > 0);
// Milisegundos hasta que se acaba la fase de escucha (null si pasa de 6 s).
async function hastaQueCorra(page, desde = Date.now()) {
  while (Date.now() - desde < 6000) {
    if (!(await escuchando(page))) return Date.now() - desde;
    await page.waitForTimeout(40);
  }
  return null;
}
function revisar(nombre, ms, min, max) {
  const ok = ms !== null && ms >= min && ms <= max;
  if (!ok) fallos++;
  console.log(`${ok ? "OK " : "MAL"} ${nombre}: ${ms === null ? "nunca" : ms + " ms"} (esperado ${min}–${max})`);
}

// 1) La voz termina a los 700 ms: el reloj arranca poco después (120 ms de espera + 700 ms).
let page = await abrir({ voz: true, termina: 700 });
await page.getByRole("button", { name: "Empezar" }).click();
revisar("voz que termina a los 700 ms", await hastaQueCorra(page), 700, 1300);
await page.context().close();

// 2) La voz nunca avisa: arranca por el tope de 3,5 s.
page = await abrir({ voz: true, termina: null });
await page.getByRole("button", { name: "Empezar" }).click();
revisar("voz que nunca avisa (tope)", await hastaQueCorra(page), 3300, 4200);
await page.context().close();

// 3) Sin voz china: sonido de práctica (WebAudio, 0,8 s).
page = await abrir({ voz: false, termina: 700 });
await page.getByRole("button", { name: "Empezar" }).click();
revisar("sonido de práctica (0,8 s)", await hastaQueCorra(page), 800, 1500);
const osc = await page.evaluate(() => window.__osc ?? 0);
const habla = await page.evaluate(() => window.__hablado ?? 0);
console.log(`${osc >= 1 && habla === 0 ? "OK " : "MAL"} osciladores creados: ${osc}, locuciones de voz: ${habla}`);
if (!(osc >= 1 && habla === 0)) fallos++;
console.log("   nota:", await page.getByText(/Sin voz china/).count() ? "avisa que no hay voz china" : "NO avisa");
await page.context().close();

// 4) Repetir el audio a media escucha no debe arrancar el reloj con el aviso del audio cortado.
page = await abrir({ voz: true, termina: 700 });
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(400);
const repetido = Date.now();
await page.getByRole("button", { name: "Oír otra vez" }).click();
revisar("repetir a los 400 ms (desde la repetición)", await hastaQueCorra(page, repetido), 650, 1300);
await page.context().close();

// 5) Contestar mientras se escucha cuenta como acierto o fallo normal, sin esperar al audio.
page = await abrir({ voz: true, termina: null });
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(500);
await page.getByRole("group", { name: "Tono" }).getByRole("button").first().click();
await page.waitForTimeout(300);
const respondido = (await page.getByText(/era el tono|¡Capturado!/).count()) > 0;
console.log(`${respondido ? "OK " : "MAL"} se puede contestar durante la escucha`);
if (!respondido) fallos++;
await page.context().close();

await browser.close();
console.log(fallos ? `\n${fallos} fallo(s)` : "\nTodo bien");
process.exit(fallos ? 1 : 0);
