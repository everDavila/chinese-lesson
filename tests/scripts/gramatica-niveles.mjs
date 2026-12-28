// Recorrido y capturas de /lab/gramatica-niveles con HSK 2 y 3: cada tipo de ejercicio antes y
// después de responder, en claro (y HSK 3 también en oscuro), a 390 px.
// Uso: node tests/scripts/gramatica-niveles.mjs antes|despues [puerto]
// «antes» solo captura el selector de nivel. Math.random fijo, para que se repita igual.
// Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/. No toca la base.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [mode = "despues", port = "3082"] = process.argv.slice(2);
const url = `http://localhost:${port}/es/lab/gramatica-niveles`;
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const dir = path.join(path.dirname(common), "bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const SEED = `(() => { let a = 7; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`;

const TYPES = { 2: ["Ordena", "Elige", "Al revés", "Encuentra el error", "Transforma"], 3: ["Ordena", "Elige", "Al revés", "Encuentra el error", "Transforma", "Banco de palabras"] };
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ /g, "-");
let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗"} ${msg}`);
  if (!cond) fails++;
};

const browser = await chromium.launch();
for (const scheme of mode === "antes" ? ["light"] : ["light", "dark"]) {
  const tag = scheme === "dark" ? "oscuro" : "claro";
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  await ctx.addInitScript(SEED);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: path.join(dir, `gramatica-niveles-${name}-${tag}-${mode}.png`) });
  const fits = async (what) => ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what}: nada se sale a 390 px (${tag})`);

  await page.goto(url, { waitUntil: "networkidle" });
  if (mode === "antes") {
    await shot("selector");
    break;
  }
  for (const level of scheme === "dark" ? [3] : [2, 3]) {
    await page.goto(url, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: new RegExp(`^HSK ${level}`) }).click();
    ok((await page.getByRole("button", { name: new RegExp(`^HSK ${level}`) }).getAttribute("aria-pressed")) === "true", `HSK ${level} queda marcado en el selector`);
    if (scheme === "light") {
      await page.waitForTimeout(400); // el cambio de color del botón tiene transición
      await shot(`hsk${level}-selector`);
    }
    await page.getByRole("button", { name: /^Todo mezclado/ }).click();
    const seen = new Set();
    for (let q = 0; q < 40 && seen.size < TYPES[level].length; q++) {
      const label = (await page.locator("main p").filter({ hasText: `Gramática · HSK ${level} ·` }).first().textContent()).split("·").pop().trim();
      const first = !seen.has(label);
      seen.add(label);
      if (first) {
        await page.waitForTimeout(250);
        await shot(`hsk${level}-${slug(label)}`);
        await fits(`HSK ${level} ${label}`);
      }
      if (label === "Ordena" || label === "Transforma") {
        const bank = page.locator('[aria-label="Palabras"] button');
        if (first && level === 3) {
          // Mantener presionada una ficha la hace sonar, pero no la pone en la frase.
          const n = await bank.count();
          const box = await bank.first().boundingBox();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.waitForTimeout(700);
          await page.mouse.up();
          ok((await bank.count()) === n, "mantener una ficha no la pone en la frase");
          ok((await page.locator('[aria-label="Palabras"] button span.text-xs').count()) === 0, "HSK 3: las fichas no muestran pinyin");
        }
        // Todas las fichas, trampas incluidas: sale el porqué de la trampa.
        while (await bank.count()) await bank.first().click();
        await page.getByRole("button", { name: "Comprobar" }).click();
        if (first) ok(await page.getByText(/sobra:/).first().isVisible(), `HSK ${level} ${label}: usar la trampa explica por qué sobra`);
      } else if (label === "Encuentra el error") {
        await page.locator('[aria-label="Frase con un error"] button').first().click();
      } else if (label === "Banco de palabras") {
        for (let k = 0; k < 3; k++) await page.locator('[aria-label="Banco de palabras"] button:not(.invisible)').first().click();
        await page.getByRole("button", { name: "Comprobar" }).click();
      } else {
        await page.locator("main ul li button").first().click();
      }
      if (first) {
        await page.waitForTimeout(250);
        await shot(`hsk${level}-${slug(label)}-respondida`);
        await fits(`HSK ${level} ${label} respondida`);
      }
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
      if (await page.getByRole("button", { name: "Otras 10 mezcladas" }).isVisible()) await page.getByRole("button", { name: "Otras 10 mezcladas" }).click();
    }
    ok(seen.size === TYPES[level].length, `HSK ${level}: salieron los ${TYPES[level].length} tipos (${[...seen].join(", ")}) (${tag})`);
  }
  ok(errors.length === 0, `sin errores de página (${tag})${errors.length ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exit(fails ? 1 : 0);
