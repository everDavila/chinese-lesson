// Rastreador HSK: qué pestaña del menú marca (antes Perfil, ahora Aprende) y el botón de volver.
// Uso: node scripts/capturas-rastreador-aprende.mjs <antes|despues> <base> <ruta>
// Usa la sesión de prueba de tests/.auth/alumno.json; solo lee.
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [etapa = "x", base = "http://localhost:3000", ruta = "/es/aprende/hsk/1"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(fs.readFileSync("tests/.auth/alumno.json", "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const ctx = await browser.newContext({ storageState: state, viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(base + ruta, { waitUntil: "load", timeout: 180000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("[data-word-tile]").first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(800);
    // Difumina el nombre del alumno si aparece en la cabecera.
    await page.addStyleTag({ content: "[data-user-name]{filter:blur(6px)}" });
    await page.screenshot({ path: `${dir}/39-rastreador-menu-${ancho}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png` });
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
