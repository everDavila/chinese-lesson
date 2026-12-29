// Rastreador por nivel (/estudiante/progreso): la parte de arriba, donde van los botones para aprender o repasar ese nivel.
// Uso: node scripts/capturas-rastreador-botones.mjs <antes|despues> <base> [sesión] [nivel]
// La sesión (por defecto tests/.auth/alumno.json, alumno de prueba) solo lee: no practica ni guarda nada.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [etapa = "x", base = "http://localhost:3000", sesion = "tests/.auth/alumno.json", nivel = "1"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(readFileSync(sesion, "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
for (const esquema of ["light", "dark"]) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: esquema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${base}/es/estudiante/progreso?nivel=${nivel}`, { waitUntil: "load", timeout: 180000 });
  await page.locator("main h1").waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.screenshot({ path: `${dir}/35-rastreador-hsk${nivel}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await ctx.close();
}
await browser.close();
console.log("listo");
