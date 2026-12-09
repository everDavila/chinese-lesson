// Capturas de «Aprende» del alumno (sesión de tests/.auth-dev/alumno.json, base de desarrollo).
// Uso: node tests/scripts/capturas-aprende.mjs <prefijo> [puerto]
//   p. ej. `antes` o `despues`. Guarda en bitacora-capturas/AAAA-MM-DD/ (ignorada por git).
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [prefix = "despues", port = "3070"] = process.argv.slice(2);
const day = new Date().toISOString().slice(0, 10);
const dir = `bitacora-capturas/${day}`;
mkdirSync(dir, { recursive: true });
const widths = [360, 390, 430, 768, 1440];
const browser = await chromium.launch();
const report = [];
for (const theme of ["dark", "light"]) {
  for (const w of widths) {
    const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: w, height: w >= 768 ? 900 : 800 }, colorScheme: theme });
    await ctx.addInitScript((th) => localStorage.setItem("theme", th), theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
    await page.goto(`http://localhost:${port}/es/aprende`, { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.screenshot({ path: `${dir}/aprende-${prefix}-${theme}-${w}-pagina.png`, fullPage: true });
    if (w === 390) await page.screenshot({ path: `${dir}/aprende-${prefix}-${theme}-${w}-viewport.png` });
    report.push({ theme, w, overflow, errors: errors.length, url: page.url() });
    await ctx.close();
  }
}
await browser.close();
console.table(report);
