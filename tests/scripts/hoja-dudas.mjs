// Hoja de frases sueltas con una duda (tanda 6 de scripts/hoja-profesora.mjs): marcar, corregir, copiar y seguir donde se quedó.
// Uso: node tests/scripts/hoja-dudas.mjs <hoja.html> [carpeta-de-salida]
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const file = pathToFileURL(process.argv[2]).href;
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-28";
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
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-dudas-${n}-${tag}.png` }); };
  await shot("inicio");
  ok((await page.locator("#list > li").count()) === 14, "catorce frases");
  ok(!/undefined|null|__/.test(await page.locator("body").innerText()), "ningún dato suelto");
  await page.locator("label.pick", { has: page.locator("#p0-ok") }).click();
  await page.locator("label.pick", { has: page.locator("#p1-raro") }).click();
  await page.locator("#t1").fill("今年夏天没有去年热。");
  await page.locator("#d1 summary").click();
  await page.locator("#d1").scrollIntoViewIfNeeded();
  await shot("marcada");
  const text = await page.locator("#result").inputValue();
  ok(text.startsWith("Revisión 6 · 2 de 14") && text.includes("1. NATURAL · 他今天又忘记了带相机。\n   [hsk3/you-zai-ordena-1/otra]") && text.includes("2. SUENA RARO · 今年没有去年夏天那么热。\n   → 今年夏天没有去年热。"), "el mensaje trae número, id y corrección");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("Revisión 6"), "copia el mensaje");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 14 marcadas", "sigue donde se quedó al recargar");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
