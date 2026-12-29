// Captura el juego de Parejas del banco de pruebas en móvil (servidor ya levantado).
// Uso: node scripts/capturas-parejas.mjs <prefijo> [puerto]   (p. ej. antes / despues)
import { chromium } from "@playwright/test";
const [prefijo = "x", port = "3001"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-08/parejas";
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=parejas`, { waitUntil: "networkidle" });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(1500);
const tiles = () => page.locator("main .grid.grid-cols-2 > div > button, main .grid.grid-cols-2 button");
const total = await tiles().count();
const n = total / 2;
const info = { fichas: total };
const shot = (nombre) => page.screenshot({ path: `${dir}/${prefijo}-${nombre}-360.png` });
await shot("1-inicio");
const matched = () => page.locator("main .grid button[class*='rating-3']").count();
// 2) elegir una ficha de la izquierda
await tiles().nth(0).click(); await page.waitForTimeout(200);
await shot("2-ficha-elegida");
// 3) buscar una ficha de la derecha que no coincida (error)
let m0 = await matched(), wrongShot = false;
for (let i = n; i < total && !wrongShot; i++) {
  await tiles().nth(i).click(); await page.waitForTimeout(120);
  if ((await matched()) === m0) { await shot("3-error"); wrongShot = true; }
  else { m0 = await matched(); await tiles().nth(0).click().catch(() => {}); break; }
}
info.errorCapturado = wrongShot;
// 4) pista (solo existe en la rama nueva)
const pista = page.getByRole("button", { name: "Pista" });
info.hayBotonPista = (await pista.count()) > 0;
if (info.hayBotonPista) {
  await page.waitForTimeout(800);
  const libres = await tiles().evaluateAll((els, n) => els.slice(0, n).map((e, i) => [i, e.disabled, e.className.includes("rating-3")]).filter(([, d, mt]) => !d && !mt).map(([i]) => i), n);
  if (libres.length) { await tiles().nth(libres[1] ?? libres[0]).click(); await page.waitForTimeout(150); await pista.click({ timeout: 5000 }); await page.waitForTimeout(250); await shot("4-pista"); }
}
// 5) completar la ronda a fuerza bruta (reinicia la página para partir de cero) y capturar el resultado
await page.reload({ waitUntil: "networkidle" });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(1200);
const seleccionada = (i) => tiles().nth(i).evaluate((e) => e.className.includes("border-foreground"));
for (let guard = 0; guard < 60; guard++) {
  if (await page.getByText("Ronda completa").count()) break;
  const estado = await tiles().evaluateAll((els) => els.map((e) => !e.disabled && !e.className.includes("rating-3")));
  const izq = estado.slice(0, n).findIndex(Boolean);
  if (izq < 0) break;
  for (let j = n; j < total; j++) {
    if (!estado[j]) continue;
    if (!(await seleccionada(izq))) await tiles().nth(izq).click({ timeout: 3000 });
    try {
      await tiles().nth(j).click({ timeout: 3000 }); await page.waitForTimeout(250);
      if (await page.getByText("Ronda completa").count()) break;
      if (await tiles().nth(izq).isDisabled({ timeout: 1000 })) break;
    } catch {
      if (await page.getByText("Ronda completa").count()) break;
      throw new Error(`no se pudo tocar la ficha ${j}`);
    }
  }
}
await page.waitForTimeout(800);
info.rondaCompleta = (await page.getByText("Ronda completa").count()) > 0;
await shot("5-ronda-completa");
console.log(JSON.stringify(info));
await browser.close();
