// Hoja de revisión de textos (scripts/hoja-textos.html): marcar, escribir, cerrar, copiar y seguir donde se quedó.
// Uso: node tests/scripts/hoja-textos.mjs <hoja.html> [carpeta-de-salida]
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";

const file = pathToFileURL(process.argv[2]).href;
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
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
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-textos-${n}-${tag}.png` }); };
  const result = () => page.locator("#result").inputValue();
  await shot("inicio");
  ok((await page.locator("#list > details").count()) === 12, "doce textos");
  // Primer texto: todo bien. Se cierra y abre el segundo.
  await page.locator("#c0").click();
  ok(!(await page.locator("#d0").evaluate((d) => d.open)) && (await page.locator("#d1").evaluate((d) => d.open)), "al cerrar uno se abre el siguiente");
  ok((await result()).includes("谁的手机？ · TODO BIEN"), "«todo bien» queda dicho");
  // Segundo: una oración rara, con corrección.
  await page.locator("#r1-L7").click();
  await page.locator("#t1-L7").fill("六点，雨停了，\n我们还在那儿聊天儿。");
  ok((await result()).includes("1 POR CORREGIR (sin terminar)"), "lo marcado sin cerrar se distingue");
  await shot("marcada");
  await page.locator("#c1").click();
  const text = await result();
  ok(/^Revisión 2 · 2 de 12 textos terminados/.test(text) && text.includes("1 POR CORREGIR, el resto bien\n   [hsk1-esta-lloviendo]\n   L7: ") && text.includes("→ 六点，雨停了， / 我们还在那儿聊天儿。"), "el mensaje trae id, oración y corrección");
  // Una opción de HSK 3 también se marca; desmarcar la quita.
  await page.locator("#d11 > summary").click();
  await page.locator("#r11-P2-A").click();
  ok((await result()).includes("P2-A: 他的箱子很大"), "las opciones en chino se revisan");
  await page.locator("#d11 .doubt summary").click();
  await page.locator("#r11-P2-A").scrollIntoViewIfNeeded();
  await shot("preguntas");
  await page.locator("#r11-P2-A").click();
  ok(!(await result()).includes("hsk3-el-taxista"), "tocar otra vez quita la marca");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 12 textos" && (await page.locator("#t1-L7").inputValue()).includes("雨停了"), "sigue donde se quedó al recargar");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, "").startsWith("Revisión 2"), "copia el mensaje");
  for (let i = 2; i < 12; i++) await page.locator(`#c${i}`).click();
  ok((await page.locator("#count").textContent()) === "12 de 12 textos" && (await page.evaluate(() => document.activeElement.textContent)) === "Para terminar", "al cerrar el último lleva al final");
  await shot("final");
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nada se sale a lo ancho");
  ok(!errors.length, `sin errores${errors[0] ? `: ${errors[0]}` : ""}`);
  await ctx.close();
}
await Promise.all([[360, "light"], [390, "dark"], [1000, "light"]].map(([w, s]) => run(w, s).catch((e) => { fails++; console.log(`✗ ${w}: ${e.message.slice(0, 400)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
