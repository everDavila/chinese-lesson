// Cabecera de la portada: «Cómo funciona» → «Lecturas». Captura la parte de arriba a 360 y 1440 px.
// Uso: node tests/scripts/capturas-cabecera-lecturas.mjs antes|despues [puerto]
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [mode = "despues", port = "3000"] = process.argv.slice(2);
const base = mode === "antes" ? "https://renshi.davila.uno" : `http://localhost:${port}`;
const dir = `bitacora-capturas/${new Date().toISOString().slice(0, 10)}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const report = [];
for (const w of [360, 1440]) {
  const page = await browser.newPage({ viewport: { width: w, height: w > 800 ? 500 : 640 }, colorScheme: "light" });
  await page.goto(`${base}/es`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const link = await page.locator("header nav a").first().textContent();
  await page.screenshot({ path: `${dir}/30-cabecera-lecturas-${w}-${mode}.png` });
  report.push({ w, overflow, firstLink: link?.trim() });
  await page.close();
}
await browser.close();
console.table(report);
