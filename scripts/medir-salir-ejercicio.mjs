// Mide cuánto tarda «Salir» de un ejercicio en devolver el selector de Practicar,
// con la sesión de alumno de la base de desarrollo (npm run test:sesion:dev ...).
// Dos recorridos: «desde el selector» (lo normal: se elige el ejercicio en Practicar y
// se entra navegando en cliente) y «directo» (se abre la URL del ejercicio de golpe).
// Uso: node scripts/medir-salir-ejercicio.mjs [puerto] [repeticiones] [carpeta-capturas]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const veces = Number(process.argv[3] ?? 3);
const out = process.argv[4];
const base = `http://localhost:${port}`;
const EJERCICIO = "/es/estudiante?fuente=hsk-1&n=10&ejercicio=tarjeta";
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();
// Peticiones RSC a /estudiante sin ejercicio (el selector) tras el clic: navegación o refresco.
let rsc = [];
page.on("request", (r) => {
  const u = new URL(r.url());
  if (r.headers().rsc && u.pathname.endsWith("/estudiante") && !u.searchParams.has("ejercicio") && !r.headers()["next-router-prefetch"]) rsc.push(Date.now());
});
// calentar (compilación bajo demanda si es dev)
await page.goto(`${base}/es/estudiante`, { waitUntil: "networkidle", timeout: 120_000 });
await page.goto(`${base}${EJERCICIO}`, { waitUntil: "networkidle", timeout: 120_000 });

async function salir(etiqueta, i) {
  const boton = page.getByRole("link", { name: "Salir" }).first();
  await boton.waitFor({ timeout: 30_000 });
  await page.waitForTimeout(1500); // como quien mira la tarjeta antes de irse
  rsc = [];
  const t0 = Date.now();
  await boton.click();
  await page.getByText("¿Qué quieres entrenar?").waitFor({ timeout: 60_000 });
  const tSelector = Date.now() - t0;
  const franja = await page.locator("#memory-title").waitFor({ timeout: 60_000 }).then(() => Date.now() - t0).catch(() => null);
  await page.waitForTimeout(1500);
  console.log(`${etiqueta} ${i}: selector ${tSelector} ms · franja ${franja} ms · RSC del selector tras el clic: ${rsc.map((t) => `@${t - t0}ms`).join(", ") || "ninguna"}`);
  if (out && i === 1) await page.screenshot({ path: `${out}/salir-${etiqueta.replace(/\s+/g, "-")}.png` });
}

for (let i = 1; i <= veces; i++) {
  await page.goto(`${base}/es/estudiante`, { waitUntil: "networkidle", timeout: 120_000 });
  // Lo que hace el selector al pulsar «Empezar»: navegación en cliente.
  await page.evaluate((href) => window.next.router.push(href), EJERCICIO);
  await salir("desde el selector", i);
}
for (let i = 1; i <= veces; i++) {
  await page.goto(`${base}${EJERCICIO}`, { waitUntil: "networkidle", timeout: 120_000 });
  await salir("directo", i);
}
await browser.close();
