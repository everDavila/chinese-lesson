// Capturas del acierto/fallo en los labs (emparejar, quiz, gramática) antes y después
// de pasarlos a los colores comunes de Practicar (practice/answer-tone.ts).
// Uso: node tests/scripts/capturas-labs-acierto.mjs antes|despues [puerto] [primer número]
// Los labs barajan con Math.random: se fija la semilla en la página para que antes y
// después muestren lo mismo. Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [mode = "despues", port = "3017", first = "90"] = process.argv.slice(2);
const base = `http://localhost:${port}/es/lab/`;
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const dir = path.join(path.dirname(common), "bitacora-capturas", new Date().toISOString().slice(0, 10));
mkdirSync(dir, { recursive: true });

// Math.random determinista (mulberry32), inyectado antes de que cargue la página.
const SEED = `(() => { let a = 42; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;

const browser = await chromium.launch();
const report = [];
let n = Number(first);
for (const scheme of ["light", "dark"]) {
  const tag = scheme === "dark" ? "oscuro" : "claro";
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(SEED);
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  const shot = async (name, full = false) => {
    await page.waitForTimeout(400);
    const file = `${String(n++).padStart(2, "0")}-lab-${name}-${tag}-${mode}.png`;
    await page.screenshot({ path: path.join(dir, file), fullPage: full });
    report.push({ file, errors: errors.length });
  };

  // Emparejar: cada ficha del banco al primer hueco libre (algunas bien, otras mal) y enviar.
  await page.goto(base + "emparejar", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Empezar" }).click();
  const chips = page.locator("section[data-bank] [aria-label]");
  for (let guard = 0; guard < 12 && (await chips.count()); guard++) {
    await chips.first().click();
    await page.locator('[aria-label$=", vacío"]').first().click();
  }
  await page.getByRole("button", { name: "Enviar respuestas" }).click();
  await shot("emparejar", true);

  // Quiz: empezar y responder la primera opción (bien o mal, según toque).
  await page.goto(base + "quiz", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Empezar|Jugar|Comenzar/ }).first().click();
  await page.locator("main button[type=button]").filter({ hasNot: page.locator("svg[aria-label]") }).first().waitFor();
  const options = page.locator("main div.grid button");
  await options.first().click();
  await shot("quiz");

  // Gramática: una frase que no coincide y luego la revisión.
  await page.goto(base + "gramatica", { waitUntil: "networkidle" });
  await page.locator("input").first().fill("我");
  await page.getByRole("button", { name: "Revisar" }).click();
  await shot("gramatica");
  await ctx.close();
}
await browser.close();
console.log(dir);
console.table(report);
