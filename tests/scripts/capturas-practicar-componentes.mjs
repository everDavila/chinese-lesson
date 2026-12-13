// Capturas de Practicar para la bitácora: mismos estados antes y después de
// sacar la sesión, la carcasa y la opción de respuesta a componentes comunes.
// Uso: node tests/scripts/capturas-practicar-componentes.mjs antes|despues [puerto] [ejercicios]
//   ejercicios: lista separada por comas de ?p= del piloto (por defecto elegir,oir)
// Sin sesión ni base de escritura: usa /lab/xiaomo/pilot (signedIn = false).
// Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/ (ignorada por git).
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [mode = "despues", port = "3017", list = "elegir,oir"] = process.argv.slice(2);
const base = `http://localhost:${port}/es/lab/xiaomo/pilot?p=`;
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const day = new Date().toISOString().slice(0, 10);
const dir = path.join(path.dirname(common), "bitacora-capturas", day);
mkdirSync(dir, { recursive: true });

const browser = await chromium.launch();
const report = [];
let n = 10;

// Las opciones son los botones de la lista de respuestas (no los de la cabecera).
const options = (page) => page.locator("main ul button");
const panel = (page) => page.locator('[role="status"][aria-live="polite"]').last();

async function open(p, scheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  await page.goto(base + p, { waitUntil: "networkidle" });
  await options(page).first().waitFor();
  return { ctx, page, errors };
}

async function shot(page, name, errors) {
  await page.waitForTimeout(500);
  const file = `${String(n++).padStart(2, "0")}-practicar-${name}-${mode}.png`;
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: path.join(dir, file) });
  report.push({ file, overflow, errors: errors.length });
}

for (const p of list.split(",")) {
  for (const scheme of ["light", "dark"]) {
    const tag = `${p}-${scheme === "dark" ? "oscuro" : "claro"}`;
    // 1. Pregunta sin responder.
    let { ctx, page, errors } = await open(p, scheme);
    await shot(page, `${tag}-pregunta`, errors);
    // 2. Acierto y fallo: se prueba cada opción en una carga limpia hasta tener ambos.
    const total = await options(page).count();
    const got = {};
    for (let i = 0; i < total && !(got.bien && got.mal); i++) {
      if (i > 0) ({ ctx, page, errors } = await (async () => { await ctx.close(); return open(p, scheme); })());
      await options(page).nth(i).click();
      const title = await panel(page).locator("p").first().innerText();
      const kind = /bien/i.test(title) ? "bien" : "mal";
      if (got[kind]) continue;
      got[kind] = true;
      await shot(page, `${tag}-${kind}`, errors);
    }
    // 3. Pantalla final: responder siempre la primera opción hasta terminar.
    if (scheme === "light") {
      await ctx.close();
      ({ ctx, page, errors } = await open(p, scheme));
      for (let guard = 0; guard < 60; guard++) {
        if (await page.getByRole("heading", { name: "¡Listo!" }).count()) break;
        await options(page).first().click();
        await panel(page).getByRole("button", { name: /Siguiente|Terminar/ }).click();
      }
      await page.getByRole("heading", { name: "¡Listo!" }).waitFor();
      await shot(page, `${tag}-final`, errors);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(dir);
console.table(report);
