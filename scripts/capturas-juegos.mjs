// Capturas de la portada de Juegos (móvil 360 y escritorio 1280), claro y oscuro.
// Sesión de alumno de la base de desarrollo (tests/.auth-dev/alumno.json).
// Uso: node scripts/capturas-juegos.mjs [puerto] [prefijo] [carpeta-salida] [ruta]  (ruta: juegos o juegos/coleccion)
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3080";
const prefijo = process.argv[3] ?? "juegos";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-09";
const ruta = process.argv[5] ?? "juegos";
const browser = await chromium.launch();
for (const esquema of ["dark", "light"]) {
  for (const [nombre, viewport, movil] of [["360", { width: 360, height: 800 }, true], ["1280", { width: 1280, height: 900 }, false]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce", storageState: "tests/.auth-dev/alumno.json" });
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${port}/es/${ruta}`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    console.log(esquema, nombre, page.url(), overflow ? "SCROLL HORIZONTAL" : "ok");
    await page.screenshot({ path: `${out}/${prefijo}-${esquema}-${nombre}.png`, fullPage: true });
    await ctx.close();
  }
}
await browser.close();
