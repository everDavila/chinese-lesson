// Capturas de la pregunta en casillas (Elegir y Pinyin) a 360x640, oscuro y claro,
// con la sesión de alumno de la base de desarrollo. Avanza hasta ver una palabra
// de varios caracteres. Uso: node scripts/capturas-hanzi-celdas.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();
for (const esquema of ["dark", "light"]) {
  const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: esquema, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
  const page = await ctx.newPage();
  for (const [nombre, ej] of [["elegir", "elegir"], ["pinyin", "pinyin"]]) {
    await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=10&ejercicio=${ej}`, { waitUntil: "networkidle", timeout: 120_000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: `${out}/celdas-${nombre}-${esquema}-1.png` });
    if (esquema === "dark") {
      // buscar una palabra de 2+ caracteres: se responde mal a propósito y se avanza
      for (let i = 0; i < 14; i++) {
        const n = await page.locator('main > div.rounded-xl [lang="zh-Hans"] .font-hanzi').count();
        if (n >= 2) { await page.screenshot({ path: `${out}/celdas-${nombre}-${esquema}-larga.png` }); break; }
        if (nombre === "elegir") await page.locator("ul button").first().click();
        else { await page.locator("input").first().fill("x"); await page.keyboard.press("Enter"); }
        await page.getByRole("button", { name: /Siguiente|Continuar/ }).first().click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(300);
      }
    }
  }
  await ctx.close();
}
await browser.close();
