// Capturas del rastreador y del pie con la sesión de alumno de dev (solo lectura). Uso: node scripts/capturas-rastreador-pie.mjs, con el servidor de dev en el 3016.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = "./bitacora-capturas/2026-12-27/";
const browser = await chromium.launch();
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.route("**/*", (r) => (r.request().method() === "POST" && r.request().headers()["next-action"] ? r.abort() : r.continue()));
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto("http://localhost:3016/es/aprende/hsk/1?vista=lista&estado=mastered", { timeout: 180000 });
  await page.locator("[data-word-row]").first().waitFor({ timeout: 120000 });
  await page.waitForTimeout(1500);
  const sfx = scheme === "dark" ? "-oscuro" : "";
  await page.screenshot({ path: `${out}sesion-04-rastreador-lista-ya-la-se-390${sfx}-despues.png` });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}sesion-14-rastreador-fila-y-pie-390${sfx}-despues.png` });
  console.log(scheme, "resumen:", await page.getByText("en progreso ·").first().innerText(), "| fila:", (await page.locator("[data-word-row]").first().innerText()).replace(/\n/g, " / "), "| errores:", errs.length);
  await ctx.close();
}
await browser.close();
