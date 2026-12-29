// Emparejar en pantallas anchas (y a 390 px, para ver que el celular no cambia): inicio, fallo y ronda resuelta.
// Uso: node scripts/capturas-emparejar-ancho.mjs <antes|despues> [puerto]. Banco de pruebas: no guarda nada.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { displayMeaning } from "../src/lib/pairing.ts";
import { BENCH_PAIRS } from "../src/lib/xiaomo-bench-sample.ts";

const [etapa = "antes", port = "3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
mkdirSync(dir, { recursive: true });
const meaning = new Map(BENCH_PAIRS.map(([h, , es]) => [h, displayMeaning(es)]));
const browser = await chromium.launch();
const recorrer = async (width, height, colorScheme) => {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: "reduce" });
  const foto = (n) => page.screenshot({ path: `${dir}/${n}-${width}${colorScheme === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=parejas20&fuente=x&n=20`, { waitUntil: "load", timeout: 60000 });
  const izq = page.locator("main button[lang='zh-Hans']:enabled");
  const der = page.locator("main button[lang='es']:enabled");
  await izq.first().waitFor();
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(1500);
  await foto("40-emparejar-tablero");
  // Cabe sin desplazar: la barra de Pista termina dentro de la pantalla y no tapa el mensaje.
  const medida = await page.evaluate(() => ({ mensaje: Math.round(document.querySelector("main [role=status]").getBoundingClientRect().bottom), pista: Math.round([...document.querySelectorAll("button")].find((b) => b.innerText === "Pista").getBoundingClientRect().top), scrollX: document.documentElement.scrollWidth > innerWidth }));
  const alto = () => page.evaluate(() => Math.round(document.querySelector("main .grid button").parentElement.closest(".grid").getBoundingClientRect().height));
  const antesDeAcertar = await alto();
  const primera = (await izq.first().innerText()).trim();
  await izq.first().click();
  await der.nth((await der.first().innerText()).trim() === meaning.get(primera) ? 1 : 0).click();
  await page.waitForTimeout(200);
  await foto("41-emparejar-fallo");
  await der.getByText(meaning.get(primera), { exact: true }).click();
  while (await izq.count()) {
    const h = (await izq.first().innerText()).trim();
    await izq.first().click();
    await der.getByText(meaning.get(h), { exact: true }).click();
  }
  await page.waitForTimeout(200);
  await foto("42-emparejar-ronda-resuelta");
  console.log(width, height, colorScheme, medida, { saltoAlAcertar: (await alto()) - antesDeAcertar });
  await page.close();
};
await Promise.all([recorrer(1366, 768, "dark"), recorrer(1440, 900, "light"), recorrer(820, 1000, "dark"), recorrer(390, 844, "dark")]);
await browser.close();
