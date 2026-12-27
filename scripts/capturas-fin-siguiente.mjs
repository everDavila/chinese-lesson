// Pantalla «¡Práctica completada!» al terminar Tarjetas y Estudiar (la ficha), con la fila «Sigue con estas palabras».
// Usa el piloto del laboratorio (/es/lab/xiaomo/pilot): sin sesión, no guarda nada.
// Uso: node scripts/capturas-fin-siguiente.mjs <antes|despues> <base>
import { chromium } from "@playwright/test";
const [etapa = "x", base = "http://localhost:3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const browser = await chromium.launch();
for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const ctx = await browser.newContext({ viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const nombre = (que) => `${dir}/38-fin-${que}-${ancho}${esquema === "dark" ? "-oscuro" : ""}-${etapa}.png`;
    // Tarjetas: mostrar la respuesta y valorar «Bien» (3) hasta el final.
    await page.goto(`${base}/es/lab/xiaomo/pilot?p=tarjeta`, { waitUntil: "load", timeout: 180000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (let i = 0; i < 40; i++) {
      if (await page.getByRole("heading", { name: "¡Práctica completada!" }).isVisible()) break;
      await page.locator("body").click({ position: { x: 5, y: 5 } }).catch(() => {});
      await page.keyboard.press("Enter");
      await page.waitForTimeout(250);
      await page.keyboard.press("3");
      await page.waitForTimeout(350);
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: nombre("tarjetas"), fullPage: true });
    // Estudiar (la ficha): «Siguiente palabra» hasta «Terminar».
    await page.goto(`${base}/es/lab/xiaomo/pilot?p=ficha`, { waitUntil: "load", timeout: 180000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (let i = 0; i < 40; i++) {
      if (await page.getByRole("heading", { name: "¡Práctica completada!" }).isVisible()) break;
      await page.getByRole("button", { name: /Siguiente palabra|Terminar/ }).click();
      await page.waitForTimeout(300);
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: nombre("estudiar"), fullPage: true });
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
