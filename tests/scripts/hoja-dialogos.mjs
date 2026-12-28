// Hoja de revisión de «Responde» (scripts/hoja-dialogos.html): marcar, decir por qué, escribir, cerrar, copiar y seguir donde se quedó.
// Uso: node tests/scripts/hoja-dialogos.mjs <hoja.html> [carpeta-de-salida]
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
  const shot = async (n) => { await page.waitForTimeout(200); await page.screenshot({ path: `${out}/hoja-responde-${n}-${tag}.png` }); };
  const result = () => page.locator("#result").inputValue();
  await shot("inicio");
  ok((await page.locator("#list > details").count()) === 12, "doce conversaciones");
  ok((await page.locator("#d0 .buena").count()) === 2 && (await page.locator("#d0 .falsa").count()) === 4, "dos turnos con su respuesta buena y dos falsas");
  // Primera: todo bien. Se cierra y abre la segunda.
  await page.locator("#c0").click();
  ok(!(await page.locator("#d0").evaluate((d) => d.open)) && (await page.locator("#d1").evaluate((d) => d.open)), "al cerrar una se abre la siguiente");
  ok((await result()).includes("你星期天做什么？ · TODO BIEN"), "«todo bien» queda dicho");
  // Segunda: la buena con corrección, una falsa que serviría y otra sin motivo.
  await page.locator("#r1-T1-A").click();
  await page.locator("#t1-T1-A").fill("不用了，\n我喝水就行。");
  ok((await result()).includes("1 POR CORREGIR (sin terminar)"), "lo marcado sin cerrar se distingue");
  await page.locator("#r1-T1-B").click();
  ok((await result()).includes("T1-B: 我想吃米饭。 · NO DIJO POR QUÉ"), "una falsa sin motivo se avisa");
  await page.locator("#w1-T1-B-raro").click();
  await page.locator("#w1-T1-B-vale").click();
  await page.locator("#r1-T1-A").scrollIntoViewIfNeeded();
  await shot("marcada");
  await page.locator("#c1").click();
  const text = await result();
  ok(/^Revisión 4 · 2 de 12 conversaciones terminadas/.test(text) && text.includes("2 POR CORREGIR, el resto bien\n   [h1-te]\n   T1-A: ") && text.includes("→ 不用了， / 我喝水就行。"), "el mensaje trae id, renglón y corrección");
  ok(text.includes("T1-B: 我想吃米饭。 · TAMBIÉN PODRÍA RESPONDER") && !text.includes("SUENA RARO"), "el motivo cambia y queda uno solo");
  // Desmarcar quita la conversación del mensaje.
  await page.locator("#d11 > summary").click();
  await page.locator("#r11-T2").click();
  ok((await result()).includes("T2: 早上七点。你能起床吗？"), "lo que te dicen también se marca");
  await page.locator("#d11 .doubt summary").click();
  await page.locator("#d11 .doubt").scrollIntoViewIfNeeded();
  await shot("dudas");
  await page.locator("#r11-T2").click();
  ok(!(await result()).includes("h3-montana"), "tocar otra vez quita la marca");
  await page.reload();
  ok((await page.locator("#count").textContent()) === "2 de 12 conversaciones" && (await page.locator("#t1-T1-A").inputValue()).includes("不用了") && (await page.locator("#w1-T1-B-vale").getAttribute("aria-pressed")) === "true", "sigue donde se quedó al recargar");
  await page.locator("#copy").click();
  await page.getByText("Copiado. Pégalo en el chat.").waitFor();
  ok((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, "").startsWith("Revisión 4"), "copia el mensaje");
  for (let i = 2; i < 12; i++) await page.locator(`#c${i}`).click();
  ok((await page.locator("#count").textContent()) === "12 de 12 conversaciones" && (await page.evaluate(() => document.activeElement.textContent)) === "Para terminar", "al cerrar la última lleva al final");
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
