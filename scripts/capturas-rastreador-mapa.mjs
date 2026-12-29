// Rastreador HSK (/estudiante/progreso?nivel=1): mapa, lista y ficha al tocar, a 390 y 1366 px, en claro y oscuro.
// Uso: node scripts/capturas-rastreador-mapa.mjs <antes|despues> <base> [sesión]
// La sesión (por defecto tests/.auth/alumno.json, alumno de prueba) solo lee: no practica ni guarda nada.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [etapa = "x", base = "http://localhost:3000", sesion = "tests/.auth/alumno.json"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(readFileSync(sesion, "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const ctx = await browser.newContext({ storageState: state, viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const nombre = (que) => `${dir}/36-rastreador-${que}-${ancho}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png`;
    await page.goto(`${base}/es/estudiante/progreso?nivel=1`, { waitUntil: "load", timeout: 180000 });
    await page.locator("main h1").waitFor({ timeout: 120000 });
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: nombre("arriba") });
    // El mapa: desde el primer hanzi.
    await page.locator('main [lang="zh-Hans"]').first().scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, -120));
    await page.waitForTimeout(300);
    await page.screenshot({ path: nombre("mapa") });
    if (etapa !== "antes") {
      // Ficha al tocar una palabra.
      await page.locator("[data-word-tile]").nth(5).click();
      await page.locator('[role="dialog"]').waitFor({ timeout: 10000 });
      await page.waitForTimeout(400);
      await page.screenshot({ path: nombre("ficha") });
      await page.keyboard.press("Escape");
      // Vista lista.
      await page.goto(`${base}/es/estudiante/progreso?nivel=1&vista=lista`, { waitUntil: "load", timeout: 180000 });
      await page.locator("main h1").waitFor({ timeout: 120000 });
      await page.waitForTimeout(1000);
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.locator("[data-word-row]").first().scrollIntoViewIfNeeded();
      await page.evaluate(() => window.scrollBy(0, -160));
      await page.waitForTimeout(300);
      await page.screenshot({ path: nombre("lista") });
    }
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
