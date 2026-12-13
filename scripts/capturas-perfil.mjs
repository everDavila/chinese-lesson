// Capturas de página completa de Perfil del alumno (y su diagnóstico) en varios anchos, claro y oscuro.
// Usa la sesión guardada de la base de desarrollo (tests/.auth-dev/alumno.json).
// Uso: node scripts/capturas-perfil.mjs [puerto] [prefijo] [carpeta-salida] [ruta] [anchos separados por coma]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3070";
const prefijo = process.argv[3] ?? "perfil";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-09/perfil";
const ruta = "/" + (process.argv[5] ?? "es/estudiante/perfil").replace(/^\/+/, "");
const anchos = (process.argv[6] ?? "360,390,430,768,1440").split(",").map(Number);
const browser = await chromium.launch();
for (const esquema of ["dark", "light"]) {
  for (const w of anchos) {
    const movil = w < 600;
    const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 800 : w < 1000 ? 1024 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce", storageState: "tests/.auth-dev/alumno.json" });
    await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
    const page = await ctx.newPage();
    const errores = [];
    page.on("console", (m) => m.type() === "error" && errores.push(m.text()));
    await page.goto(`http://localhost:${port}${ruta}`, { waitUntil: "networkidle", timeout: 180_000 });
    await page.waitForTimeout(2000);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    console.log(esquema, w, page.url().replace(/^https?:\/\/[^/]+/, ""), overflow ? "SCROLL HORIZONTAL" : "ok", errores.length ? `errores: ${errores.slice(0, 2).join(" | ")}` : "");
    await page.screenshot({ path: `${out}/${prefijo}-${esquema}-${w}.png`, fullPage: true });
    await ctx.close();
  }
}
await browser.close();
