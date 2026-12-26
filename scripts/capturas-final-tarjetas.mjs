// Pantalla final de Emparejar («Repasar estas N con tarjetas») y las tarjetas que abre, a 390 px.
// Sesión de alumno real, pero sin guardar nada: se bloquea todo POST (las server actions).
// Uso: node scripts/capturas-final-tarjetas.mjs [puerto]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3000";
const base = `http://localhost:${port}/es/estudiante`;
const dir = "bitacora-capturas/2026-12-26";
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: "tests/.auth/alumno.json", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce" });
let blocked = 0;
await ctx.route("**/*", (r) => (r.request().method() === "GET" ? r.fallback() : (blocked++, r.abort())));
const page = await ctx.newPage();
page.setDefaultTimeout(15_000);
await page.goto(`${base}?ejercicio=emparejar`, { timeout: 40_000 });
const dialog = page.getByRole("dialog");
await dialog.getByText("Alta frecuencia", { exact: true }).click();
await dialog.getByText("Sigue aquí").waitFor();
const source = await dialog.locator("input[name=fuente]:checked").inputValue();
await page.goto(`${base}?fuente=${source}&n=5&ejercicio=emparejar`, { timeout: 40_000 });
const left = page.locator("main button[lang='zh-Hans']"), right = page.locator("main button[lang='es']");
await left.first().waitFor();
const hanzi = await left.allInnerTexts();
for (let guard = 0; guard < 12 && !(await page.getByText("¡Listo!").count()); guard++) {
  const next = page.getByRole("button", { name: /Siguiente ronda|Repasar los fallos|Terminar/ }).and(page.locator(":enabled"));
  if (await next.count()) { await next.first().click(); await page.waitForTimeout(400); continue; }
  for (let i = 0; i < (await left.count()); i++) {
    for (let j = 0; j < (await right.count()); j++) {
      if (!(await left.nth(i).count()) || (await left.nth(i).isDisabled())) break;
      if (await right.nth(j).isDisabled()) continue;
      if ((await left.nth(i).getAttribute("aria-pressed")) !== "true") await left.nth(i).click();
      await right.nth(j).click();
      await page.waitForTimeout(150);
    }
  }
}
await page.getByText("¡Listo!").waitFor();
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.screenshot({ path: `${dir}/19-final-repasar-con-tarjetas-despues.png` });
await page.getByRole("link", { name: /con tarjeta/ }).click();
await page.waitForURL(/repaso=estas/);
await page.getByText("Las que acabas de practicar").first().waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: `${dir}/20-tarjetas-de-lo-practicado-despues.png` });
console.log({ hanzi, ids: new URL(page.url()).searchParams.get("palabras").split(",").length, blocked });
await page.goto(`${base}?fuente=${source}&n=20&ejercicio=tarjeta&vistas=si`, { timeout: 40_000 });
await page.waitForTimeout(1000);
console.log("vistas:", (await page.locator("body").innerText()).match(/Frecuencia[^\n]*/)?.[0], (await page.locator("body").innerText()).match(/\d+ ?\/ ?\d+/)?.[0]);
await browser.close();
