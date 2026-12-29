// Inicio del alumno: al volver desde Practicar (a los 150 ms y apenas sale el saludo) y ya cargado, en claro y oscuro a 390 px.
// Uso: node scripts/capturas-inicio-por-partes.mjs <antes|despues> <base> [sesión]
//   antes:   node scripts/capturas-inicio-por-partes.mjs antes https://renshi.davila.uno
//   despues: node scripts/capturas-inicio-por-partes.mjs despues http://localhost:3000
// La sesión (por defecto tests/.auth/alumno.json, alumno de prueba) solo lee: no practica ni guarda nada.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [etapa = "x", base = "http://localhost:3000", sesion = "tests/.auth/alumno.json"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(readFileSync(sesion, "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
for (const esquema of ["light", "dark"]) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: esquema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const sufijo = `${esquema === "dark" ? "-oscuro" : ""}-${etapa}`;
  // Calienta la ruta (en desarrollo, la primera compilación tarda).
  await page.goto(`${base}/es`, { waitUntil: "load", timeout: 180000 });
  await page.locator("#today-title").waitFor({ timeout: 120000 });
  await page.goto(`${base}/es/estudiante`, { waitUntil: "load", timeout: 180000 });
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  // Vuelve al inicio con el enlace de la app y captura a los 150 ms.
  await page.locator('a[href="/es"]:visible').first().click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${dir}/30-inicio-volviendo${sufijo}.png` });
  // Apenas sale el saludo: lo que se ve mientras llegan los bloques (antes no había nada hasta tener todo).
  await page.locator("main h1").first().waitFor({ timeout: 60000 });
  await page.screenshot({ path: `${dir}/32-inicio-saludo-visible${sufijo}.png` });
  await page.locator("#today-title").waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${dir}/31-inicio-cargado${sufijo}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
console.log("listo");
