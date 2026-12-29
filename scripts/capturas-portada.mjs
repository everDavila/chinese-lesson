// Capturas de la portada pública y de su maqueta en /lab/portada (móvil 360 y escritorio
// 1280), claro y oscuro, sin sesión (como la ve un visitante).
// Uso: node scripts/capturas-portada.mjs [puerto] [prefijo] [carpeta-salida] [ruta]
//   ruta: "" (la portada actual), "lab/portada" o "lab/portada?para=profes"
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3092";
const prefijo = process.argv[3] ?? "portada";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-10";
const ruta = process.argv[5] ?? "";
const browser = await chromium.launch();
for (const esquema of ["light", "dark"]) {
  for (const [nombre, viewport, movil] of [["360", { width: 360, height: 800 }, true], ["1280", { width: 1280, height: 900 }, false]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${port}/es/${ruta}`, { waitUntil: "networkidle", timeout: 180_000 }).catch(() => {});
    await page.waitForTimeout(3000);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    console.log(esquema, nombre, page.url(), overflow ? "SCROLL HORIZONTAL" : "ok");
    await page.screenshot({ path: `${out}/${prefijo}-${esquema}-${nombre}.png`, fullPage: true });
    await ctx.close();
  }
}
await browser.close();
