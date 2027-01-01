// Capturas de la ficha nueva de «Descubrir» (Aprende guiado) y del pie «Tu próxima sesión» (Practicar con).
// No pasa de la primera ficha: no marca palabras como vistas. Úsalo contra la base de desarrollo.
// Uso: node tests/scripts/tarjeta-y-pie.mjs http://localhost:<puerto> <carpeta> tests/.auth-dev/alumno.json [fuente]
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("@playwright/test");

const [, , base, out, auth, fuente = "hsk-3"] = process.argv;
const sizes = [["360", { width: 360, height: 740 }], ["390", { width: 390, height: 844 }], ["1280", { width: 1280, height: 800 }]];
const browser = await chromium.launch();
for (const [name, vp] of sizes) {
  for (const theme of ["claro", "oscuro"]) {
    const ctx = await browser.newContext({ viewport: vp, storageState: auth, colorScheme: theme === "oscuro" ? "dark" : "light", deviceScaleFactor: name === "1280" ? 1 : 2 });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);

    await page.goto(`${base}/es/lab/practicar-con`, { waitUntil: "networkidle", timeout: 90000 });
    await page.screenshot({ path: `${out}/pie-sin-elegir-${name}-${theme}.png` });
    await page.locator("button.pra-cell:not([disabled])").nth(1).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/pie-elegido-${name}-${theme}.png` });

    await page.goto(`${base}/es/lab/aprende-guiado?fuente=${fuente}`, { waitUntil: "networkidle", timeout: 90000 });
    await page.getByRole("button", { name: /Empezar con/ }).click();
    await page.locator(".gsc").waitFor();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/tarjeta-${name}-${theme}.png` });
    // Todo lo de la ficha a la vista: más frases y los apartados plegados.
    if (await page.locator(".gsc-toggle").count()) await page.locator(".gsc-toggle").click();
    for (const s of await page.locator(".gsc-folds summary").all()) await s.click();
    await page.screenshot({ path: `${out}/tarjeta-completa-${name}-${theme}.png`, fullPage: true });
    await ctx.close();
  }
}
await browser.close();
