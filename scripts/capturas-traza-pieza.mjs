// Piloto «Traza la pieza» (/es/lab/gramatica-trazo, sin sesión, no guarda nada): la frase con hueco,
// la pista tras dos trazos fallados, la pieza mostrada con «No me sale» y el final.
// Uso (desde la raíz del checkout principal): node <ruta>/scripts/capturas-traza-pieza.mjs <base>
import { chromium } from "@playwright/test";
const [base = "http://localhost:3001"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-27";
const browser = await chromium.launch();

// Un trazo que no se parece a nada: una diagonal de esquina a esquina.
async function badStroke(page) {
  const box = await page.locator('[aria-label^="Casilla 1"]').boundingBox();
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height * 0.9);
  await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(box.x + box.width * (0.1 + 0.07 * k), box.y + box.height * (0.9 - 0.07 * k));
  await page.mouse.up();
  await page.waitForTimeout(400);
}

for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const sufijo = `${ancho}${esquema === "dark" ? "-oscuro" : ""}`;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(`${base}/es/lab/gramatica-trazo`, { waitUntil: "load", timeout: 180000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    if (movil && esquema === "light") await page.screenshot({ path: `${dir}/16-traza-inicio-${sufijo}.png` });
    await page.getByRole("button", { name: "Empezar" }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/17-traza-frase-${sufijo}.png` });
    if (!movil) { await ctx.close(); continue; }
    await badStroke(page);
    await badStroke(page);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/18-traza-pista-${sufijo}.png` });
    await page.getByRole("button", { name: "No me sale" }).click();
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/19-traza-mostrada-${sufijo}.png` });
    for (let i = 0; i < 10; i++) {
      const sig = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
      if (await sig.isVisible()) { await sig.click(); await page.waitForTimeout(800); }
      const ayuda = page.getByRole("button", { name: "No me sale" });
      if (!(await ayuda.isVisible())) break;
      if (i % 3 === 0) await badStroke(page);
      await ayuda.click();
      await page.waitForTimeout(1800);
    }
    const fin = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
    if (await fin.isVisible()) await fin.click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/20-traza-final-${sufijo}.png` });
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
