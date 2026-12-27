// Capturas de «Ordenar» con frases ajustadas (contenido/ordenar-ajustes.json): un orden
// alternativo válido y un corte revisado. Base de desarrollo y alumno de pruebas.
// Uso: node scripts/capturas-ordenar-ordenes.mjs <puerto> <antes|despues>
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [port = "3002", tag = "despues"] = process.argv.slice(2);
const out = "D:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
mkdirSync(out, { recursive: true });
const cases = [
  // 我今天不舒服: se pone «今天 我 不 舒服», que también vale.
  { n: "28", name: "ordenar-otro-orden", sense: "c8152197-7c71-46c7-83e2-90c904ae5791", put: ["今天", "我", "不", "舒服"] },
  // 我只能给你十分钟: antes salía «十分 / 钟»; ahora «十 / 分钟».
  { n: "29", name: "ordenar-corte", sense: "478e1591-62dc-4fb6-a88c-ce6ffe57121e", put: null },
];
const browser = await chromium.launch();
for (const c of cases) {
  const ctx = await browser.newContext({ storageState: "D:/reposGIT/chinese-lesson/tests/.auth-dev/alumno.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/estudiante?repaso=estas&palabras=${c.sense}&ejercicio=ordenar`, { waitUntil: "load", timeout: 90_000 });
  await page.getByText("Ordena la frase").waitFor({ timeout: 60_000 });
  if (c.put) {
    for (const zh of c.put) await page.getByRole("button", { name: `Poner ${zh}`, exact: true }).click();
    await page.getByRole("button", { name: "Comprobar" }).click();
    await page.waitForTimeout(800);
  }
  await page.screenshot({ path: `${out}/${c.n}-${c.name}-390-${tag}.png` });
  console.log(`${c.n}-${c.name}-390-${tag}.png`);
  await ctx.close();
}
await browser.close();
