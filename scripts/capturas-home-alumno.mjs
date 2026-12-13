// Capturas de página completa del Inicio del alumno (móvil 360 y escritorio 1280), claro y oscuro.
// Usa la sesión guardada de la base de desarrollo (tests/.auth-dev/alumno.json).
// Uso: node scripts/capturas-home-alumno.mjs [puerto] [prefijo] [carpeta-salida]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3070";
const prefijo = process.argv[3] ?? "home";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-09";
const vistas = [["360", { width: 360, height: 800 }, true], ["1280", { width: 1280, height: 900 }, false]];
const browser = await chromium.launch();
for (const esquema of ["dark", "light"]) {
  for (const [nombre, viewport, movil] of vistas) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce", storageState: "tests/.auth-dev/alumno.json" });
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${port}/es`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    console.log(esquema, nombre, page.url(), overflow ? "SCROLL HORIZONTAL" : "ok");
    await page.screenshot({ path: `${out}/${prefijo}-${esquema}-${nombre}.png`, fullPage: true });
    await ctx.close();
  }
}
await browser.close();
