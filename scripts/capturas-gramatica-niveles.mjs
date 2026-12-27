// Piloto «Gramática por niveles» (/es/lab/gramatica-niveles, sin sesión, no guarda nada): inicio, cada tipo
// (Ordena, Elige, Al revés) antes y después de responder, y el final. La tanda es al azar: se captura la
// primera aparición de cada tipo. Uso (desde la raíz del checkout principal):
//   node <ruta>/scripts/capturas-gramatica-niveles.mjs <base>
import { chromium } from "@playwright/test";
const [base = "http://localhost:3001"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-27";
const browser = await chromium.launch();
const TITLES = { "Ordena la frase": "ordena", "Elige la pieza que falta": "elige", "¿Qué significa?": "al-reves" };

for (const [ancho, esquema] of [[390, "light"], [390, "dark"], [1366, "light"]]) {
  const movil = ancho < 600;
  const sufijo = `${ancho}${esquema === "dark" ? "-oscuro" : ""}`;
  const ctx = await browser.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, colorScheme: esquema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${base}/es/lab/gramatica-niveles`, { waitUntil: "load", timeout: 180000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.screenshot({ path: `${dir}/22-niveles-inicio-${sufijo}.png`, fullPage: movil });
  await page.getByRole("button", { name: "Empezar" }).click();
  await page.waitForTimeout(800);
  const seen = new Set();
  let n = 0;
  for (let i = 0; i < 10; i++) {
    const title = await page.locator("h1").first().innerText();
    const type = TITLES[title.trim()];
    const shoot = type && !seen.has(type);
    const num = { ordena: 23, elige: 24, "al-reves": 25 }[type];
    if (shoot) await page.screenshot({ path: `${dir}/${num}-niveles-${type}-${sufijo}.png` });
    if (type === "ordena") {
      // Pone las fichas en el orden en que aparecen (casi siempre mal): así se ve «Era así».
      const bank = page.getByRole("group", { name: "Palabras" }).or(page.locator('[aria-label="Palabras"]'));
      while ((await bank.getByRole("button").count()) > 0) await bank.getByRole("button").first().click();
      await page.getByRole("button", { name: "Comprobar" }).click();
    } else {
      // Elige y Al revés: la segunda opción una vez, la primera la otra (se ven acierto y fallo).
      const opts = page.locator("ul").first().getByRole("button");
      await opts.nth(n++ % 2).click();
    }
    await page.waitForTimeout(500);
    if (shoot) {
      await page.screenshot({ path: `${dir}/${num}-niveles-${type}-respuesta-${sufijo}.png` });
      seen.add(type);
    }
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    await page.waitForTimeout(500);
  }
  await page.screenshot({ path: `${dir}/26-niveles-final-${sufijo}.png`, fullPage: movil });
  console.log(sufijo, [...seen].join(","));
  await ctx.close();
}
await browser.close();
console.log("listo");
