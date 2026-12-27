// Resultado de Emparejar y la ficha que abre cada palabra, a 390 px, claro y oscuro.
// Sesión de alumno real, sin guardar nada: se bloquea todo envío (las server actions).
// Uso: node scripts/capturas-emparejar-ficha.mjs <antes|despues> [puerto]
import { chromium } from "@playwright/test";
const [etapa = "x", port = "3000"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const browser = await chromium.launch();
await Promise.all(["light", "dark"].map(async (colorScheme) => {
  const ctx = await browser.newContext({ storageState: "tests/.auth/alumno.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, reducedMotion: "reduce", serviceWorkers: "block" });
  await ctx.route("**/*", (r) => (["GET", "HEAD"].includes(r.request().method()) ? r.fallback() : r.abort()));
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (name) => page.screenshot({ path: `${dir}/${name}${colorScheme === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=5&ejercicio=emparejar`, { waitUntil: "load", timeout: 45_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const free = page.locator("main button[lang='zh-Hans']:enabled"), options = page.locator("main button[lang='es']:enabled");
  const skip = page.getByRole("button", { name: /^(Siguiente ronda|Ver el resultado)$/ });
  const finished = page.getByRole("heading", { name: "¡Práctica completada!" });
  await free.first().waitFor();
  for (let i = 0; i < 80 && !(await finished.count()); i++) {
    if (await skip.count()) { await skip.click({ timeout: 1000 }).catch(() => {}); continue; }
    if (!(await free.count())) { await page.waitForTimeout(100); continue; }
    if ((await free.first().getAttribute("aria-pressed")) !== "true") await free.first().click();
    await options.nth(i % (await options.count())).click();
    await page.waitForTimeout(100);
  }
  await finished.waitFor();
  await page.waitForTimeout(300);
  await shot("27-emparejar-resultado-filas");
  const row = page.locator("main li button").first();
  if (await row.count()) {
    await row.click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(400);
    await shot("28-emparejar-ficha");
  }
  console.log(colorScheme, "errores de página:", errors.length, errors.slice(0, 2));
  await ctx.close();
}));
await browser.close();
