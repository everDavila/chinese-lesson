// «Lecturas» (/aprende sin cuenta) y el Paso 0: antes (producción) y después (local).
// Uso: node tests/scripts/capturas-lecturas.mjs antes|despues [puerto]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [mode = "despues", port = "3000"] = process.argv.slice(2);
const base = mode === "antes" ? "https://renshi.davila.uno" : `http://localhost:${port}`;
const dir = `bitacora-capturas/${new Date().toISOString().slice(0, 10)}`;
mkdirSync(dir, { recursive: true });
const shots = [
  ["40-lecturas-390", "/es/aprende", 390, "light"],
  ["41-lecturas-1440", "/es/aprende", 1440, "light"],
  ["42-lecturas-390-oscuro", "/es/aprende", 390, "dark"],
  ["43-paso-0-390", "/es/aprende/que-es-saber-chino", 390, "light"],
];
const browser = await chromium.launch();
const report = [];
for (const [name, path, w, theme] of shots) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 800 ? 900 : 844 }, colorScheme: theme });
  await ctx.addInitScript((th) => localStorage.setItem("theme", th), theme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 120)));
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${dir}/${name}-${mode}.png`, fullPage: true });
  report.push({ name, overflow, errors: errors.length, first: errors[0] ?? "" });
  await ctx.close();
}
await browser.close();
console.table(report);
