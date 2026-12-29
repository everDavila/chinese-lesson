// Hoja de frases nuevas para usos sin ejemplo (tanda 7 de scripts/hoja-profesora.mjs): marcar, corregir, copiar y seguir donde se quedó.
// Uso: node tests/scripts/hoja-usos.mjs <hoja.html> [carpeta-de-salida]
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const file = pathToFileURL(process.argv[2]).href;
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-29";
let fails = 0;
const browser = await chromium.launch();
async function run(width, scheme) {
  const tag = `${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ok = (c, t) => { if (!c) fails++; console.log(`${c ? "✓" : "✗"} ${tag}: ${t}`); };
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(file);
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-usos-${n}-${tag}.png` }); };
  await shot("inicio");
  ok((await page.locator("#list > li").count()) === 17, "diecisiete frases");
  ok(!/undefined|null|__/.test(await page.locator("body").innerText()), "ningún dato suelto");
  await page.locator("label.pick", { has: page.locator("#p0-ok") }).click();
  await page.locator("label.pick", { has: page.locator("#p1-raro") }).click();
  await page.locator("#t1").fill("外面很冷，我们坐车去吧。");
  await page.locator("#d1 summary").click();
  await page.locator("#d1").scrollIntoViewIfNeeded();
  await shot("marcada");
  const text = await page.locator("#result").inputValue();
  ok(text.startsWith("Revisión 7 · 2 de 17") && text.includes("1. NATURAL · 已经十点了，他还是没来。\n   [还是-todavía]") && text.includes("2. SUENA RARO · 外面很冷，我们还是坐车去吧。\n   → 外面很冷，我们坐车去吧。"), "el mensaje trae número, id y corrección");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("Revisión 7"), "copia el mensaje");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 17 marcadas", "sigue donde se quedó al recargar");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
