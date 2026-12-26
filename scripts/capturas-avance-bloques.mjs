// Avance por bloque en el selector de Practicar, a 390 px, claro y oscuro (sesión de alumno de prueba; solo mira, no practica).
// Uso: node scripts/capturas-avance-bloques.mjs <antes|despues> [puerto]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [etapa = "x", port = "3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
for (const colorScheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ storageState: "tests/.auth/alumno.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/estudiante?ejercicio=emparejar`, { waitUntil: "load", timeout: 45_000 });
  await page.getByRole("dialog").waitFor({ timeout: 20_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  for (const [n, tab] of [[16, "Alta frecuencia"], [17, "Radicales"], [18, "Nivel HSK"]]) {
    await page.getByRole("dialog").getByText(tab, { exact: true }).first().click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${dir}/${n}-avance-${tab.toLowerCase().replaceAll(" ", "-")}${colorScheme === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  }
  await ctx.close();
}
await browser.close();
