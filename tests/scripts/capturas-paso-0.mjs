// Capturas del capítulo «Paso 0 · Qué significa saber chino» para la bitácora.
// Uso: node tests/scripts/capturas-paso-0.mjs antes   (producción, sin el capítulo)
//      node tests/scripts/capturas-paso-0.mjs despues [puerto]   (local + vista del alumno)
// Guarda en bitacora-capturas/AAAA-MM-DD/ (ignorada por git).
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";

const [mode = "despues", port = "3071"] = process.argv.slice(2);
const base = mode === "antes" ? "https://renshi.davila.uno" : `http://localhost:${port}`;
const day = new Date().toISOString().slice(0, 10);
const dir = `bitacora-capturas/${day}`;
mkdirSync(dir, { recursive: true });

const shots = [
  { name: `01-aprende-publico-${mode}`, path: "/es/aprende", full: false },
  ...(mode === "despues"
    ? [
        { name: "02-paso-0-capitulo", path: "/es/aprende/que-es-saber-chino", full: true },
        { name: "03-paso-0-alumno-fundamentos", path: "/es/aprende", full: true, student: true },
      ]
    : []),
];

const browser = await chromium.launch();
const report = [];
for (const s of shots) {
  const auth = s.student ? "tests/.auth-dev/alumno.json" : undefined;
  if (auth && !existsSync(auth)) { report.push({ shot: s.name, skipped: "sin sesión de alumno" }); continue; }
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light", storageState: auth });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  await page.goto(base + s.path, { waitUntil: "networkidle" });
  if (s.student) {
    // Abre el grupo «Primeros pasos» de Fundamentos para que se vea el Paso 0.
    const summary = page.locator("details[name=learn-foundations] summary").first();
    await summary.scrollIntoViewIfNeeded();
    await summary.click();
  }
  await page.waitForTimeout(600);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: `${dir}/${s.name}.png`, fullPage: s.full });
  report.push({ shot: s.name, url: page.url(), overflow, errors: errors.length });
  await ctx.close();
}
await browser.close();
console.table(report);
