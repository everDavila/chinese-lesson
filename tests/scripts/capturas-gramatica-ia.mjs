// Capturas del piloto /lab/gramatica para la bitácora (validación con IA).
// Uso: node tests/scripts/capturas-gramatica-ia.mjs <antes|despues> [puerto] [primer número] [carpeta]
// Escribe en <carpeta>/NN-gramatica-ia-<caso>-<tema>-<modo>.png, a 390 px.
// Con sesión (estado de Playwright en tests/.auth/<archivo>.json) si existe PLAYWRIGHT_AUTH.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [mode = "antes", port = "3018", first = "1", dir = "bitacora-capturas/captura"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });

// Consigna 1 del material: «Quiero ir a China.» (Usa 想; base: 我想去中国。)
const CASES = [
  { id: "estructura", text: "我很想去中国" }, // usa el patrón, no está en la base
  { id: "sin-patron", text: "我要去中国" }, // correcta, sin 想
  { id: "orden", text: "我去想中国" }, // mal orden
];

const browser = await chromium.launch();
let n = Number(first);
for (const theme of ["claro", "oscuro"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    ...(process.env.PLAYWRIGHT_AUTH ? { storageState: process.env.PLAYWRIGHT_AUTH } : {}),
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`http://localhost:${port}/es/lab/gramatica`, { waitUntil: "networkidle" });
  await page.evaluate((t) => localStorage.setItem("theme", t === "oscuro" ? "dark" : "light"), theme);
  for (const c of CASES) {
    await page.reload({ waitUntil: "networkidle" });
    await page.getByLabel("Tu frase en chino").fill(c.text);
    await page.getByRole("button", { name: "Revisar", exact: true }).click();
    // La IA puede tardar: se espera a que no quede «Revisando».
    await page.waitForTimeout(500);
    await page.getByText("Revisando tu frase").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
    const result = page.locator("[aria-live=polite]").first();
    await result.scrollIntoViewIfNeeded();
    const file = `${dir}/${String(n++).padStart(2, "0")}-gramatica-ia-${c.id}-${theme}-${mode}.png`;
    await page.screenshot({ path: file });
    console.log(file, "·", (await result.innerText()).replace(/\s+/g, " ").slice(0, 160));
  }
  if (errors.length) console.log("errores de página:", errors);
  await context.close();
}
await browser.close();
