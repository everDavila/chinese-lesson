// Escribir al terminar la última palabra: la fila «Sigue con estas palabras» en lugar de «Siguiente palabra».
// Usa /es/lab/estudiante (sin sesión, no guarda nada): abre la última palabra y la resuelve con «No me sale».
// Uso: node scripts/capturas-fin-escribir.mjs <antes|despues> <base>
import { chromium } from "@playwright/test";
const [etapa = "x", base = "http://localhost:3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const browser = await chromium.launch();
for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await page.goto(`${base}/es/lab/estudiante`, { waitUntil: "load", timeout: 180000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("main ul li button").last().click();
    for (let i = 0; i < 12; i++) {
      const ayuda = page.getByRole("button", { name: "No me sale" });
      if (!(await ayuda.isVisible())) break;
      await ayuda.click();
      await page.waitForTimeout(2500);
    }
    // Mismo encuadre antes y después: la franja de acciones arriba, a alto de pantalla (la captura de
    // página completa deja la paginación fija a media página, tapando la fila).
    await page.getByRole("button", { name: "Reiniciar" }).first().evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -(window.innerHeight < 900 ? 380 : 260)));
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/40-fin-escribir-${ancho}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png` });
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
