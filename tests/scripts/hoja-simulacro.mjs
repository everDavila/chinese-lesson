// Hoja de revisión del Simulacro (tanda 3 de scripts/hoja-profesora.mjs): respuestas a la vista, marcar una oración u opción y copiar.
// Lo común a las dos hojas de textos se prueba en hoja-textos.mjs.
// Uso: node tests/scripts/hoja-simulacro.mjs <hoja.html> [carpeta-de-salida]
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
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-simulacro-${n}-${tag}.png` }); };
  const result = () => page.locator("#result").inputValue();
  await shot("inicio");
  ok((await page.locator("#list > details").count()) === 20, "veinte partes");
  ok(!/undefined|null/.test(await page.locator("#list").innerHTML()), "ningún dato suelto");
  // Escenas 5, tres opciones 15, réplicas 5; en los bancos la respuesta va en su hueco.
  ok((await page.locator(".nota", { hasText: "La respuesta que damos por buena" }).count()) === 20, "una respuesta señalada en cada pregunta con opciones");
  ok((await page.locator(".nota", { hasText: "Sobra" }).count()) === 3, "la que sobra está señalada en los tres grupos");
  await page.locator("#c0").click();
  await page.locator("#d1 .doubt summary").click();
  await shot("opciones");
  await page.locator("#r1-6-C").click();
  await page.locator("#t1-6-C").fill("也可以");
  await page.locator("#c1").click();
  const text = await result();
  ok(/^Revisión 3 · 2 de 20 partes terminadas/.test(text) && text.includes("1. Preguntas 1 a 5 · TODO BIEN\n   [p-escenas]") && text.includes("[p-6]\n   6-C: 打车\n   → 也可以"), "el mensaje trae id, opción y comentario");
  for (const [i, n] of [[11, "replicas"], [12, "banco"], [18, "caracteres"]]) {
    await page.locator("#list > details[open] > summary").click();
    await page.locator(`#d${i} > summary`).click();
    await page.locator(`#d${i}`).evaluate((d) => d.scrollIntoView());
    await shot(n);
  }
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("Revisión 3"), "copia el mensaje");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 20 partes", "sigue donde se quedó al recargar");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
