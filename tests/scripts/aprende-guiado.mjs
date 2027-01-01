// Recorre la sesión guiada de /lab/aprende-guiado de punta a punta (responde lo que sea) y captura cada paso.
// Marca palabras como vistas: úsalo contra la base de desarrollo.
// Uso: node tests/scripts/aprende-guiado.mjs http://localhost:<puerto> <carpeta> tests/.auth-dev/alumno.json hsk-3
// Cada clic espera como mucho 1,5 s: un botón que ya no responde (pareja hecha, pregunta cerrada) no frena el recorrido.
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");

const [, , base, out, auth, fuente = "hsk-3"] = process.argv;
const started = Date.now();
const log = (...a) => console.log(`${((Date.now() - started) / 1000).toFixed(0)} s`, ...a);
const b = await chromium.launch();
// ANCHO y ALTO cambian la ventana (por omisión 390 × 844); OSCURO=1 usa el tema oscuro.
const ctx = await b.newContext({ storageState: auth, viewport: { width: Number(process.env.ANCHO ?? 390), height: Number(process.env.ALTO ?? 844) }, colorScheme: process.env.OSCURO ? "dark" : "light", deviceScaleFactor: process.env.ANCHO ? 1 : 2 });
const p = await ctx.newPage();
p.setDefaultTimeout(4000);
p.on("pageerror", (e) => log("pageerror", e.message));
const tap = (loc) => loc.click({ timeout: 1500 }).then(() => true, () => false);
const shot = (name) => p.screenshot({ path: `${out}/${name}.png` });
const seen = (re) => p.getByText(re).count().then((n) => n > 0);
const NEXT = /^\s*(Siguiente|Continuar|Comprobar|Seguir|Ver resultado|Terminar)/;
const HANZI = /[\u4e00-\u9fff]/;

async function fail(what) {
  await shot("r-fallo");
  log("no llegó a", what, "· captura r-fallo.png");
  await b.close();
  process.exit(1);
}

/** Avanza un ejercicio de opciones: pulsa «Siguiente» si está y, si no, la última opción libre. */
async function playUntil(re, what) {
  for (let i = 0; i < 80; i++) {
    if (await seen(re)) return;
    const next = p.locator("button:visible", { hasText: NEXT });
    if ((await next.count()) && (await tap(next.first()))) { await p.waitForTimeout(300); continue; }
    const opts = p.locator("main button:visible:not([disabled])");
    for (let k = (await opts.count()) - 1; k >= 0; k--) {
      const t = ((await opts.nth(k).innerText({ timeout: 1000 }).catch(() => "")) || "").trim();
      if (!t || /Salir|Pinyin|Auto|Escuchar/.test(t)) continue;
      if (await tap(opts.nth(k))) break;
    }
    await p.waitForTimeout(300);
  }
  await fail(what);
}

/** Emparejar: prueba cada hanzi con cada significado hasta que no quede ninguno. */
async function pairAll() {
  for (let round = 0; round < 30; round++) {
    const left = p.locator("main button:visible:not([disabled])", { hasText: HANZI });
    const right = p.locator("main button:visible:not([disabled])", { hasNotText: /[\u4e00-\u9fff]|Salir|Auto/ });
    const [L, R] = [await left.count(), await right.count()];
    if (!L || !R) return;
    for (let r = 0; r < R; r++) {
      if (!(await tap(left.first()))) break;
      await tap(right.nth(r));
      await p.waitForTimeout(250);
    }
  }
}

await p.goto(`${base}/lab/aprende-guiado?fuente=${fuente}`, { waitUntil: "networkidle", timeout: 60000 });
if (!(await tap(p.getByRole("button", { name: /Empezar con/ })))) await fail("Empezar");
await p.waitForTimeout(800);
await shot("r1-descubrir");
for (let i = 0; i < 12 && (await tap(p.getByRole("button", { name: /Siguiente palabra|Terminar/ }))); i++) await p.waitForTimeout(300);
await p.getByText(/Paso 2 de 3/).waitFor({ timeout: 15000 }).catch(() => fail("Paso 2"));
log("Comprender");
await shot("r2-intro-comprender");
await tap(p.getByRole("button", { name: "Seguir" }));
await p.waitForTimeout(1000);
await shot("r3-completar");
await playUntil(/Paso 3 de 3/, "Paso 3");
log("Aplicar");
await shot("r4-intro-aplicar");
await tap(p.getByRole("button", { name: "Seguir" }));
await p.waitForTimeout(1000);
await shot("r5-emparejar");
await pairAll();
log("Emparejar hecho");
await shot("r6-despues-emparejar");
await playUntil(/Aprendiste/, "Cierre");
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/r7-cierre.png`, fullPage: true });
log("Cierre");
await b.close();
