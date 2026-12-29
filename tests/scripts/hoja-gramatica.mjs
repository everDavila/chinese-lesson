// Hoja de revisión de gramática HSK 3 (tanda 5 de scripts/hoja-profesora.mjs): frases, órdenes que aceptamos, frases malas y copiar.
// Lo común a las hojas de textos se prueba en hoja-textos.mjs.
// Uso: node tests/scripts/hoja-gramatica.mjs <hoja.html> [carpeta-de-salida]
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
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-gramatica-${n}-${tag}.png` }); };
  const result = () => page.locator("#result").inputValue();
  await shot("inicio");
  ok((await page.locator("#list > details").count()) === 6, "seis temas");
  ok(!/undefined|null/.test(await page.locator("#list").innerHTML()), "ningún dato suelto");
  ok((await page.locator(".row.mal").count()) === 24, "cuatro frases malas por tema");
  await page.locator("#r0-ordena-1").click();
  await page.locator("#t0-ordena-1").fill("只有多练习才能把汉语说好");
  await page.locator("#r0-error-1-mal").click();
  const mark = (id) => page.locator(id).evaluate((e) => getComputedStyle(e, "::after").content);
  ok((await mark("#r0-error-1-mal")).includes("En realidad es correcta") && (await mark("#r0-ordena-1")).includes("Suena raro"), "la marca dice cosas distintas en una frase buena y en una mala");
  await page.locator("#r0-error-1-mal").scrollIntoViewIfNeeded();
  await shot("malas");
  await page.locator("#c0").click();
  await page.locator("#c1").click();
  const text = await result();
  ok(/^Revisión 5 · 2 de 6 temas terminados/.test(text) && text.includes("2 POR CORREGIR, el resto bien\n   [zhiyou-cai]\n   ordena-1: 只有多练习才能说好汉语。\n   → 只有多练习才能把汉语说好"), "el mensaje trae id, renglón y corrección");
  ok(text.includes("error-1-mal: 只有多休息病就能好。 · EN REALIDAD ES CORRECTA") && text.includes("TODO BIEN\n   [weile]"), "la frase mala marcada se distingue; «todo bien» queda dicho");
  await page.locator("#d2 .doubt summary").click();
  await page.locator("#d2 .doubt").scrollIntoViewIfNeeded();
  await shot("dudas");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("Revisión 5"), "copia el mensaje");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 6 temas", "sigue donde se quedó al recargar");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
