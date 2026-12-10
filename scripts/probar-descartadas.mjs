// Prueba: desde la portada (?para=lab), clic en una idea descartada → /lab con la idea
// resaltada a la vista y un correo que la nombra. Uso: node scripts/probar-descartadas.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3092";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-10";
const browser = await chromium.launch();
for (const [nombre, viewport, movil] of [["360", { width: 360, height: 800 }, true], ["1280", { width: 1280, height: 900 }, false]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: movil, hasTouch: movil, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es?para=lab`, { waitUntil: "networkidle", timeout: 180_000 }).catch(() => {});
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const card = page.locator('a[href*="#descartada-teclado-tonos"]');
  await card.scrollIntoViewIfNeeded();
  await card.click();
  await page.waitForURL(/\/lab#descartada-teclado-tonos/, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const r = await page.evaluate(() => {
    const el = document.getElementById("descartada-teclado-tonos");
    const b = el?.getBoundingClientRect();
    return {
      url: location.pathname + location.hash,
      visible: !!b && b.top >= 0 && b.bottom <= innerHeight,
      resaltada: el?.className.includes("ring-2"),
      total: document.querySelectorAll('[id^="descartada-"]').length,
      mail: decodeURIComponent(el?.querySelector("a")?.getAttribute("href") ?? "").split("&body")[0],
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  console.log(nombre, JSON.stringify(r));
  await page.screenshot({ path: `${out}/12-despues-clic-descartada-dark-${nombre}.png` });
  await ctx.close();
}
await browser.close();
