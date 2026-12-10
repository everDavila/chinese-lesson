// Capturas de «Aprende» y «Colecciones» reales (servidor ya levantado, sesión de alumno de pruebas).
// Uso: node scripts/capturas-aprende-real.mjs <carpeta> [puerto] [prefijo]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [dir = "bitacora-capturas/aprende-real", port = "3060", pre = "antes"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const vistas = [["aprende", "/es/aprende"], ["colecciones", "/es/aprende/colecciones"]];
const tamanos = [[360, 800], [390, 844], [1280, 900]];
for (const scheme of ["light", "dark"]) {
  for (const [w, h] of tamanos) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion: "reduce", storageState: "tests/.auth-dev/alumno.json" });
    const page = await ctx.newPage();
    for (const [name, path] of vistas) {
      await page.goto(`http://localhost:${port}${path}`, { waitUntil: "networkidle" });
      if (scheme === "dark") await page.evaluate(() => document.documentElement.classList.add("dark"));
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${dir}/${pre}-${name}-${scheme === "dark" ? "oscuro" : "claro"}-${w}.png`, fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(h * 2, 1600) } }).catch(() => {});
    }
    await ctx.close();
  }
}
await browser.close();
console.log("listo", dir);
