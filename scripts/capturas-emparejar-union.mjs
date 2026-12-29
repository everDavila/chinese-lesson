// Emparejar: el par acertado y la pantalla final, en claro y oscuro a 390 px (servidor de la base dev ya levantado).
// Uso: node scripts/capturas-emparejar-union.mjs <antes|despues> [puerto]
// Usa el banco de pruebas de Xiaomo (sin cuenta, no guarda nada): ahí la pantalla final cae en «Repasar con tarjetas»,
// porque «N palabras más» solo sale en una práctica de /estudiante con fuente.
import { chromium } from "@playwright/test";
const [etapa = "x", port = "3001"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const url = `http://localhost:${port}/es/lab/xiaomo/pilot?p=parejas`;
const browser = await chromium.launch();
const info = {};
for (const esquema of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: esquema, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const sufijo = `${esquema === "dark" ? "-oscuro" : ""}-${etapa}`;
  await page.goto(url, { waitUntil: "load", timeout: 180000 });
  await page.locator("main button[lang='es']").first().waitFor({ timeout: 120000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(1000);
  const izq = () => page.locator("main button[lang='zh-Hans']");
  const der = () => page.locator("main button[lang='es']");
  const acertadas = () => page.locator("main button[lang='zh-Hans']:disabled").count();
  // Junta la primera ficha libre de la izquierda con cada significado libre hasta acertar.
  const unirUna = async () => {
    const n = await izq().count();
    let i = 0;
    while (i < n && (await izq().nth(i).isDisabled())) i++;
    if (i >= n) return false;
    const antes = await acertadas();
    for (let j = 0; j < (await der().count()); j++) {
      if (await der().nth(j).isDisabled()) continue;
      // Tras un error la ficha de la izquierda sigue elegida: tocarla otra vez la soltaría.
      if ((await izq().nth(i).getAttribute("aria-pressed")) !== "true") await izq().nth(i).click();
      if ((await izq().count()) === 0) return true;
      await der().nth(j).click();
      await page.waitForTimeout(350);
      // Con el último par la ronda termina y las fichas dan paso al resumen.
      if ((await izq().count()) === 0 || (await acertadas()) > antes) return true;
      await page.waitForTimeout(500);
    }
    return false;
  };
  // Acierta la segunda ficha (para que el significado no esté ya en su fila por casualidad) y captura.
  await unirUna();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${dir}/14-emparejar-par-acertado${sufijo}.png` });
  // Termina todas las rondas (incluida la de repaso de fallos) y captura la pantalla final.
  for (let guard = 0; guard < 40; guard++) {
    if (await page.getByText("¡Listo!").count()) break;
    const siguiente = page.getByRole("button", { name: /Siguiente ronda|Repasar los fallos|Terminar/ }).and(page.locator(":enabled"));
    if (await siguiente.count()) { await siguiente.first().click(); await page.waitForTimeout(600); continue; }
    if (!(await unirUna())) await page.waitForTimeout(400);
  }
  await page.waitForTimeout(800);
  info[esquema] = { final: (await page.getByText("¡Listo!").count()) > 0, botones: await page.locator("main a").allInnerTexts() };
  await page.screenshot({ path: `${dir}/15-emparejar-final${sufijo}.png` });
  await ctx.close();
}
console.log(JSON.stringify(info));
await browser.close();
