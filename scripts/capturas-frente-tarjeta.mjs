// Frente de la tarjeta de repaso a 360x640 (y 390x844 para pantallas altas).
// Uso: node scripts/capturas-frente-tarjeta.mjs <antes|despues> [puerto] [carpeta]
import { chromium } from "@playwright/test";
const etiqueta = process.argv[2] ?? "despues";
const port = process.argv[3] ?? "3001";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();
for (const [w, h] of [[360, 640], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(3500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const f = async (n) => { const b = await page.getByRole("button", { name: n }).first().boundingBox(); return b && Math.round(b.y); };
  console.log(etiqueta, w, "x", h, "| scroll", await page.evaluate(() => document.documentElement.scrollHeight), "| botón trazo y:", await f(/Ver el trazo/), "| mostrar respuesta y:", await f("Mostrar respuesta"));
  await page.screenshot({ path: `${out}/07-frente-tarjeta-${etiqueta}-${w}.png` });
  await ctx.close();
}
await browser.close();
