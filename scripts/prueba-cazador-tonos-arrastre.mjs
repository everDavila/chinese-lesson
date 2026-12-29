// Cazador de tonos: arrastrar el eco a una curva con toque real (CDP) y con ratón, soltar fuera
// para cancelar, tocar el eco para oírlo otra vez, y que las teclas sigan valiendo. Guarda dos capturas.
// Uso: node scripts/prueba-cazador-tonos-arrastre.mjs [puerto] [carpeta de capturas]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
await ctx.addInitScript(() => {
  localStorage.setItem("theme", "dark");
  // Sin voz china: suena el sonido de práctica (WebAudio) y se cuentan los osciladores, uno por locución.
  window.speechSynthesis.getVoices = () => [];
  const AC = window.AudioContext;
  const crear = AC.prototype.createOscillator;
  AC.prototype.createOscillator = function () { window.__osc = (window.__osc ?? 0) + 1; return crear.call(this); };
});
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
page.setDefaultTimeout(15000);
await page.goto(`http://localhost:${port}/es/lab/cazador-tonos`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(2000);
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });

let fallos = 0;
const ok = (cond, texto) => { if (!cond) fallos++; console.log(`${cond ? "OK " : "MAL"} ${texto}`); };
const centro = async (loc) => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const tile = (n) => page.getByRole("group", { name: "Tono" }).getByRole("button").nth(n);
const eco = page.locator("section[aria-live] div.relative.size-32 > div.relative.z-10");
const osc = () => page.evaluate(() => window.__osc ?? 0);
const hayResultado = async () => (await page.getByText(/era el tono|¡Capturado!/).count()) > 0;

async function dedo(desde, hasta, { soltar = true, pasos = 8, alMover } = {}) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [desde] });
  for (let i = 1; i <= pasos; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: desde.x + ((hasta.x - desde.x) * i) / pasos, y: desde.y + ((hasta.y - desde.y) * i) / pasos }] });
  }
  if (alMover) await alMover();
  if (soltar) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
async function siguiente() {
  const boton = page.getByRole("button", { name: /Siguiente tono|Ver resultado/ });
  if (await boton.count()) await boton.click();
  else await page.getByText(/era el tono|¡Capturado!/).first().waitFor({ state: "detached", timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(300);
}

await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(300);

// 1) Tocar el eco lo vuelve a oír (un oscilador más) y no contesta.
const antes = await osc();
const c = await centro(eco);
await dedo(c, c, { pasos: 0 });
await page.waitForTimeout(250);
ok((await osc()) === antes + 1 && !(await hayResultado()), `tocar el eco lo oye otra vez sin contestar (osciladores ${antes} → ${await osc()})`);

// 2) Arrastrar con el dedo a la curva 3: se resalta mientras se pasa por encima y contesta al soltar.
await page.waitForTimeout(1000);
await dedo(await centro(eco), await centro(tile(2)), {
  soltar: false,
  alMover: async () => {
    const resaltada = /ring-primary/.test((await tile(2).getAttribute("class")) ?? "");
    const fantasma = await page.locator("div.fixed.z-50 span.rounded-full").count();
    ok(resaltada && fantasma === 1, `al arrastrar, la curva se resalta y hay un eco que sigue al dedo (resaltada ${resaltada}, fantasma ${fantasma})`);
    await page.screenshot({ path: `${out}/28-arrastrando-cazador-tonos-360.png` });
  },
});
await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
await page.waitForTimeout(250);
const acierto = (await page.getByText(/¡Capturado!/).count()) > 0;
const marca = await tile(2).locator(acierto ? "svg.lucide-check" : "svg.lucide-x").count();
ok((await hayResultado()) && marca === 1, `soltar sobre la curva 3 contesta (${acierto ? "acertó: ✓" : "falló: ✕"} en esa curva)`);
const significado = (await page.locator("section[aria-live] p span").last().innerText()).trim();
ok(significado.length > 0, `la corrección muestra el significado: «${significado}»`);
await page.screenshot({ path: `${out}/29-significado-cazador-tonos-360.png` });
ok((await page.locator("div.fixed.z-50").count()) === 0, "el eco fantasma desaparece al soltar");
await siguiente();

// 3) Soltar fuera de las curvas cancela: sigue sin contestar y el eco vuelve a su sitio.
await page.waitForTimeout(500);
await dedo(await centro(eco), { x: 180, y: 110 });
await page.waitForTimeout(250);
ok(!(await hayResultado()) && (await page.locator("div.fixed.z-50").count()) === 0, "soltar fuera de las curvas cancela, sin contestar");

// 4) Con el ratón.
const t0 = await centro(eco), t1 = await centro(tile(0));
await page.mouse.move(t0.x, t0.y);
await page.mouse.down();
await page.mouse.move((t0.x + t1.x) / 2, (t0.y + t1.y) / 2, { steps: 6 });
await page.mouse.move(t1.x, t1.y, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
const marca2 = await tile(0).locator("svg.lucide-check, svg.lucide-x").count();
ok((await hayResultado()) && marca2 === 1, "con el ratón también se contesta arrastrando");
await siguiente();

// 5) Las teclas y el toque en la curva siguen valiendo.
await page.waitForTimeout(400);
await page.keyboard.press("4");
await page.waitForTimeout(250);
ok(await hayResultado(), "la tecla 4 contesta");
await siguiente();
await page.waitForTimeout(400);
await tile(1).click();
await page.waitForTimeout(250);
ok(await hayResultado(), "tocar la curva contesta");

await browser.close();
console.log(fallos ? `\n${fallos} fallo(s)` : "\nTodo bien");
process.exit(fallos ? 1 : 0);
