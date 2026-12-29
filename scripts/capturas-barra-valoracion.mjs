// Barra de valoración del reverso de la tarjeta, a 360x640, con scroll al final.
// Uso: node scripts/capturas-barra-valoracion.mjs <antes|despues> [puerto] [carpeta]
import { chromium } from "@playwright/test";
const etiqueta = process.argv[2] ?? "despues";
const port = process.argv[3] ?? "3040";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" });
await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
await page.getByRole("button", { name: "Mostrar respuesta" }).click();
await page.waitForTimeout(1500);
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await page.waitForTimeout(500);
const bar = await page.getByRole("group", { name: /Qué tal la recordabas/ }).boundingBox();
console.log(etiqueta, "barra y/alto:", bar && [Math.round(bar.y), Math.round(bar.height)], "viewport 640");
await page.screenshot({ path: `${out}/06-barra-valoracion-final-scroll-${etiqueta}-360.png` });
await browser.close();
