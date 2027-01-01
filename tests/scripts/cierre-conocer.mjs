// Capturas del cierre de «Conocer» (Estudiar): recorre las fichas y fotografía el final.
// Marca palabras como vistas: úsalo contra la base de desarrollo.
// Uso: node tests/scripts/cierre-conocer.mjs http://localhost:<puerto> <carpeta> tests/.auth-dev/alumno.json <prefijo> [n]
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("@playwright/test");

const [, , base, out, auth, prefix = "cierre", n = "5"] = process.argv;
const browser = await chromium.launch();
const runs = [["1280", { width: 1280, height: 800 }, "dark"], ["390", { width: 390, height: 844 }, "light"], ["360", { width: 360, height: 740 }, "dark"]];
for (const [name, vp, scheme] of runs) {
  const ctx = await browser.newContext({ viewport: vp, storageState: auth, colorScheme: scheme, deviceScaleFactor: name === "1280" ? 1 : 2 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(`${base}/es/estudiante?fuente=${process.env.FUENTE ?? "hsk-3"}&n=${n}&ejercicio=estudiar`, { waitUntil: "networkidle", timeout: 90000 });
  for (let i = 0; i < 80; i++) {
    const end = page.getByRole("button", { name: "Terminar" });
    if (await end.count()) { await end.click(); break; }
    await page.getByRole("button", { name: /Siguiente palabra/ }).click();
  }
  await page.locator(".fin").waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${prefix}-${name}-${scheme === "dark" ? "oscuro" : "claro"}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
