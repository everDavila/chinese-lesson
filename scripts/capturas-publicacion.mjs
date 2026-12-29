import { chromium } from "@playwright/test";
const out = process.argv[2];
const base = "https://renshi.davila.uno";
const paginas = [["01-capitulo-pictogramas", "/es/aprende/pictogramas"], ["02-capitulo-final", "/es/aprende/pictogramas", "fin"], ["03-ficha-jie", "/es/estudiante/palabra/4fdd621e-2437-413f-99f6-da8fe739207c"]];
const browser = await chromium.launch();
for (const [n, ruta, donde] of paginas) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const resp = await page.goto(base + ruta, { waitUntil: "networkidle", timeout: 90_000 });
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, borrador: /BORRADOR|Pendiente de verificar|pictogramas-hsk1-3\.json/.test(document.body.innerText), h1: document.querySelector("h1")?.innerText, texto: document.body.innerText.slice(0, 200).replace(/\s+/g, " ") }));
  if (donde === "fin") await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${n}-360.png` });
  console.log(n, resp.status(), page.url(), JSON.stringify(m));
  await ctx.close();
}
await browser.close();
