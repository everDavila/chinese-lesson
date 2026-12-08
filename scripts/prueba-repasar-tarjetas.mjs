// Mide el reverso de «Repasar tarjetas» en móvil (servidor ya levantado). Uso: node scripts/prueba-repasar-tarjetas.mjs [prefijo-captura]
import { chromium } from "@playwright/test";
const port = process.env.PLAYWRIGHT_PORT ?? "3040";
const prefijo = process.argv[2];
const browser = await chromium.launch();
const out = {};
for (const w of [360, 390]) {
  const page = await (await browser.newContext({ viewport: { width: w, height: 780 } })).newPage();
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=tarjeta`);
  await page.getByRole("button", { name: "Mostrar respuesta" }).click();
  await page.waitForTimeout(1200);
  const m = await page.evaluate(() => {
    const barra = [...document.querySelectorAll("div")].find((d) => d.className.includes?.("sticky") && d.className.includes("bottom-0"));
    const r = (e) => e && Math.round(e.getBoundingClientRect().height);
    const filas = document.querySelectorAll('[data-testid="card-examples"] li').length;
    const rotulos = [...document.querySelectorAll('[data-testid="card-examples"] li button span[aria-hidden="true"]')].map((e) => e.textContent);
    const det = document.querySelector('[data-testid="card-examples"] details');
    const li = document.querySelector('[data-testid="card-examples"] li');
    return { scrollW: document.documentElement.scrollWidth, altoBarra: r(barra), filasVisibles: filas, rotulos: rotulos.slice(0, 3), conDesplegable: !!det, resumen: det?.querySelector("summary")?.textContent.trim(), primeraFraseArriba: li && Math.round(li.getBoundingClientRect().top), primeraFraseAbajo: li && Math.round(li.getBoundingClientRect().bottom), altoVentana: innerHeight };
  });
  out[w] = m;
  if (prefijo && w === 360) await page.screenshot({ path: `bitacora-capturas/2026-12-08/${prefijo}-reverso-360.png` });
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
