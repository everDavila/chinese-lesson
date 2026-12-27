// Capturas de la ficha de estudio (Conocer) para la bitácora: primera palabra y final.
// Uso: node tests/scripts/capturas-ficha.mjs antes|despues [puerto] [primer número]
// Sin sesión: /lab/xiaomo/pilot?p=ficha. Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [mode = "despues", port = "3017", first = "96"] = process.argv.slice(2);
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const dir = path.join(path.dirname(common), "bitacora-capturas", new Date().toISOString().slice(0, 10));
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
let n = Number(first);
const report = [];
for (const scheme of ["light", "dark"]) {
  const tag = scheme === "dark" ? "oscuro" : "claro";
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme })).newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=ficha`, { waitUntil: "networkidle" });
  const shot = async (name) => {
    await page.waitForTimeout(500);
    const file = `${String(n++).padStart(2, "0")}-ficha-${name}-${tag}-${mode}.png`;
    await page.screenshot({ path: path.join(dir, file) });
    report.push({ file, errors: errors.length });
  };
  await shot("palabra");
  for (let guard = 0; guard < 40 && !(await page.getByRole("heading", { name: "¡Práctica completada!" }).count()); guard++) {
    await page.getByRole("button", { name: /Siguiente palabra|Terminar/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await shot("final");
}
await browser.close();
console.table(report);
