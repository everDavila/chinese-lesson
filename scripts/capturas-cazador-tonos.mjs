// Cazador de tonos a 360x640: inicio, jugando, fallo con corrección y pantalla final.
// Uso: node scripts/capturas-cazador-tonos.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/es/lab/cazador-tonos`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
const shot = (n) => page.screenshot({ path: `${out}/${n}-cazador-tonos-360.png` });
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
await shot("10-inicio");
console.log("desborde inicio:", await overflow());
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(600);
await shot("11-jugando");
console.log("desborde jugando:", await overflow());
const tiles = await page.getByRole("group", { name: "Tono" }).getByRole("button").all();
const box = await tiles[0].boundingBox();
console.log("casilla de tono:", Math.round(box.width), "x", Math.round(box.height), "| última casilla termina en y =", Math.round((await tiles[3].boundingBox()).y + (await tiles[3].boundingBox()).height), "de 640");
await tiles[0].click();
await page.waitForTimeout(250);
await shot("12-fallo");
// Dejar que se acabe el tiempo hasta perder las vidas.
await page.getByRole("button", { name: "Otra ronda" }).waitFor({ timeout: 30_000 });
await shot("13-final");
console.log("desborde final:", await overflow());
await browser.close();
