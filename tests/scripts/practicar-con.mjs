// Capturas del piloto «Practicar con»: la hoja de contenido abierta, HSK 2 elegido y Colecciones.
// Uso: node tests/scripts/practicar-con.mjs http://localhost:<puerto> <carpeta> tests/.auth-dev/alumno.json
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const [,, base, out, auth] = process.argv;
const browser = await chromium.launch();
for (const [name, vp] of [["movil", { width: 390, height: 844 }], ["escritorio", { width: 1280, height: 800 }]]) {
  for (const theme of ["claro", "oscuro"]) {
    const ctx = await browser.newContext({ viewport: vp, storageState: auth, colorScheme: theme === "oscuro" ? "dark" : "light", deviceScaleFactor: name === "movil" ? 2 : 1 });
    const page = await ctx.newPage();
    await page.goto(`${base}/lab/practicar-con`, { waitUntil: "networkidle" });
    await page.evaluate(() => localStorage.removeItem("renshi-lab-practicar-con"));
    await page.getByRole("button", { name: /Practicar con/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/dialogo-hoy-${name}-${theme}.png` });
    await page.locator(".pal-tabs label", { hasText: "Nivel HSK" }).click();
    await page.locator(".pal-op", { hasText: "HSK 2" }).click();
    await page.locator(".pwl-seg label", { hasText: "Todo" }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/dialogo-hsk-${name}-${theme}.png` });
    await page.getByRole("button", { name: /Practicar con «HSK 2»/ }).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/elegido-hsk2-${name}-${theme}.png` });
    await page.locator(".pwl-with").click();
    await page.locator(".pal-tabs label", { hasText: "Colecciones" }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/dialogo-colecciones-${name}-${theme}.png` });
    await ctx.close();
  }
}
await browser.close();
