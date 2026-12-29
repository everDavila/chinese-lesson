// Hoja de descripciones de trazos (scripts/hoja-trazos.mjs): dibujos, marcar, corregir, copiar y seguir donde se quedó.
// Uso: node tests/scripts/hoja-trazos.mjs <hoja.html> <carpeta-de-salida>
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const file = pathToFileURL(process.argv[2]).href;
const out = process.argv[3];
if (!out) throw new Error("Falta la carpeta de salida.");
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
  await page.screenshot({ path: `${out}/hoja-trazos-inicio-${tag}.png` });
  const n = await page.locator("#list > li").count();
  ok(n > 30, `${n} descripciones`);
  ok(await page.evaluate(() => [...document.querySelectorAll("#list > li")].every((li) => li.querySelectorAll("svg .on").length === li.querySelectorAll("svg").length && li.querySelector("svg"))), "cada dibujo resalta un trazo");
  ok(!/undefined|null|__/.test(await page.locator("body").innerText()), "ningún dato suelto");
  await page.locator("label.pick", { has: page.locator("#p0-ok") }).click();
  await page.locator("label.pick", { has: page.locator("#p1-raro") }).click();
  await page.locator("#t1").fill("cae a la derecha");
  await page.locator("#d1 summary").click();
  await page.locator("#list > li").nth(1).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${out}/hoja-trazos-marcada-${tag}.png` });
  const text = await page.locator("#result").inputValue();
  ok(text.startsWith(`Revisión 8 · 2 de ${n}`) && text.includes("1. SE ENTIENDE · va a la derecha") && text.includes("2. CONFUNDE · baja a la derecha\n   → cae a la derecha"), "el mensaje trae número, descripción y corrección");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  await page.reload();
  ok((await page.locator("#count").textContent()) === `2 de ${n} marcadas`, "sigue donde se quedó al recargar");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  if (width === 1000) await page.screenshot({ path: `${out}/hoja-trazos-entera.png`, fullPage: true });
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
