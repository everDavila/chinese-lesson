// Emparejar de corrido: fallo, fin de ronda y resultado de las 20, a 390 px en claro y oscuro.
// Uso: node scripts/capturas-emparejar-flujo.mjs <antes|despues> [puerto]
// Usa el banco de pruebas (/lab/xiaomo/pilot?p=parejas20): sin cuenta, no guarda nada.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { BENCH_PAIRS } from "../src/lib/xiaomo-bench-sample.ts";

const [etapa = "antes", port = "3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
mkdirSync(dir, { recursive: true });
const FALLADAS = ["要", "这", "好"];
const significado = new Map(BENCH_PAIRS.map(([h, , es]) => [h, es]));
// El significado se muestra con «·» y mayúscula desde el cambio; antes, tal cual.
const normal = (s) => s.toLowerCase().replace(/\s*[·;]\s*/g, ";").trim();
const browser = await chromium.launch();
for (const esquema of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: esquema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const foto = (n) => page.screenshot({ path: `${dir}/${n}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=parejas20&fuente=x&n=20`, { waitUntil: "load", timeout: 180000 });
  const izq = page.locator("main button[lang='zh-Hans']:enabled");
  const der = page.locator("main button[lang='es']:enabled");
  await izq.first().waitFor({ timeout: 120000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(1000);
  await foto("21-emparejar-inicio");
  const fallo = new Set();
  let rondas = 0;
  const final = page.getByText(/¡Listo!|¡Práctica completada!/);
  for (let guard = 0; guard < 80 && !(await final.count()); guard++) {
    if (!(await izq.count())) {
      if (rondas++ === 0) await foto("23-emparejar-fin-de-ronda");
      const boton = page.getByRole("button", { name: /Siguiente ronda|Repasar los fallos|Terminar|Ver el resultado/ });
      // La ronda también pasa sola: si ya pasó, no hay botón que tocar.
      await boton.first().click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(300);
      continue;
    }
    const hanzi = [...(await izq.first().innerText())].filter((c) => /\p{Script=Han}/u.test(c)).join("");
    const textos = await der.allInnerTexts();
    const bien = textos.findIndex((t) => normal(t) === normal(significado.get(hanzi)));
    await izq.first().click();
    if (FALLADAS.includes(hanzi) && !fallo.has(hanzi) && textos.length > 1) {
      fallo.add(hanzi);
      await der.nth(bien === 0 ? 1 : 0).click();
      if (fallo.size === 1) { await page.waitForTimeout(200); await foto("22-emparejar-fallo"); }
    }
    await der.nth(bien).click();
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(600);
  await foto("24-emparejar-resultado");
  console.log(esquema, { falladas: [...fallo], rondas, final: await final.count(), botones: await page.locator("main a, main ~ div a, main ~ div button").allInnerTexts() });
  await ctx.close();
}
await browser.close();
