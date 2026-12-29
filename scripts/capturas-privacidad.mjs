// Capturas de /privacidad y del pie con su enlace, a 390 px en claro y oscuro, para la bitácora.
// Uso: node scripts/capturas-privacidad.mjs [base]   (por defecto http://localhost:3000)
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const dir = "bitacora-capturas/2026-12-27";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`${base}/es/privacidad`);
  await page.getByRole("heading", { level: 1, name: "Privacidad" }).waitFor();
  const suffix = scheme === "dark" ? "-oscuro" : "";
  await page.screenshot({ path: `${dir}/privacidad-390${suffix}.png`, fullPage: true });
  await page.goto(`${base}/es/creditos`);
  const link = page.getByRole("link", { name: "Privacidad" });
  await link.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${dir}/pie-privacidad-390${suffix}.png` });
  await ctx.close();
}
await browser.close();
console.log("Capturas en", dir);
