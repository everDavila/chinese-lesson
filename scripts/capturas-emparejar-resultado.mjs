// Resultado de Emparejar en pantallas anchas (y a 390 px, para ver que el celular no cambia).
// Uso: node --experimental-strip-types scripts/capturas-emparejar-resultado.mjs <antes|despues> [puerto]. Banco de pruebas: no guarda nada.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { displayMeaning } from "../src/lib/pairing.ts";
import { BENCH_PAIRS } from "../src/lib/xiaomo-bench-sample.ts";

const [etapa = "antes", port = "3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
mkdirSync(dir, { recursive: true });
const meaning = new Map(BENCH_PAIRS.map(([h, , es]) => [h, displayMeaning(es)]));
const browser = await chromium.launch();
const recorrer = async (width, height, colorScheme, fallar) => {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: "reduce" });
  const nombre = `${dir}/43-emparejar-resultado${fallar.length ? "" : "-sin-errores"}-${width}${colorScheme === "dark" ? "-oscuro" : ""}`;
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=parejas20&fuente=x&n=20`, { waitUntil: "load", timeout: 60000 });
  const izq = page.locator("main button[lang='zh-Hans']:enabled");
  const der = page.locator("main button[lang='es']:enabled");
  await izq.first().waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(1500);
  for (let ronda = 0; ronda < 4; ronda++) {
    await page.getByText(`Ronda ${ronda + 1} de 4`, { exact: true }).waitFor();
    for (let n = 0; n < 5; n++) {
      const h = (await izq.first().innerText()).trim();
      await izq.first().click();
      if (fallar.includes(h) && (await der.count()) > 1) await der.nth((await der.first().innerText()).trim() === meaning.get(h) ? 1 : 0).click();
      await der.getByText(meaning.get(h), { exact: true }).click();
    }
    await page.getByRole("button", { name: /^(Siguiente ronda|Ver el resultado)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${nombre}-${etapa}.png` });
  const medida = await page.evaluate(() => {
    const barra = [...document.querySelectorAll("a,button")].find((b) => /palabras más|Practicar errores/.test(b.innerText)).getBoundingClientRect().top;
    return { altoPagina: document.documentElement.scrollHeight, palabrasALaVista: [...document.querySelectorAll("main li button")].filter((b) => b.getBoundingClientRect().bottom <= barra).length, scrollX: document.documentElement.scrollWidth > innerWidth };
  });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${nombre}-final-${etapa}.png` });
  console.log(width, height, colorScheme, `fallos ${fallar.length}`, medida);
  await page.close();
};
const F = ["要", "这", "好"];
await Promise.all([recorrer(1366, 768, "dark", F), recorrer(1440, 900, "light", F), recorrer(1440, 900, "dark", []), recorrer(820, 1000, "dark", F), recorrer(390, 844, "dark", F)]);
await browser.close();
