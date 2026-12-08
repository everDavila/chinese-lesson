// Mide cuánto tarda «Salir» de un ejercicio en devolver el selector de Practicar,
// con la sesión de alumno de la base de desarrollo (npm run test:sesion:dev ...).
// Uso: node scripts/medir-salir-ejercicio.mjs [puerto] [repeticiones] [carpeta-capturas]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const veces = Number(process.argv[3] ?? 3);
const out = process.argv[4];
const base = `http://localhost:${port}`;
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();
// calentar (compilación bajo demanda de dev)
await page.goto(`${base}/es/estudiante`, { waitUntil: "networkidle", timeout: 120_000 });
await page.goto(`${base}/es/estudiante?fuente=hsk-1&n=10&ejercicio=tarjeta`, { waitUntil: "networkidle", timeout: 120_000 });
for (let i = 1; i <= veces; i++) {
  await page.goto(`${base}/es/estudiante?fuente=hsk-1&n=10&ejercicio=tarjeta`, { waitUntil: "networkidle", timeout: 120_000 });
  const salir = page.getByRole("link", { name: "Salir" }).first();
  await salir.waitFor({ timeout: 30_000 });
  const t0 = Date.now();
  await salir.click();
  await page.getByRole("heading", { level: 1 }).filter({ hasText: "Practicar" }).waitFor({ timeout: 60_000 });
  const tTitulo = Date.now() - t0;
  await page.getByText("¿Qué quieres entrenar?").waitFor({ timeout: 60_000 });
  const tSelector = Date.now() - t0;
  const franja = await page.locator("#memory-title").waitFor({ timeout: 60_000 }).then(() => Date.now() - t0).catch(() => null);
  console.log(`salida ${i}: selector ${tSelector} ms · franja ${franja} ms`);
  if (out && i === 1) {
    await page.screenshot({ path: `${out}/salir-practicar.png` });
  }
}
await browser.close();
