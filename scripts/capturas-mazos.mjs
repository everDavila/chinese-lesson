// Capturas de los mazos del alumno: «Guardar» en la selección del rastreador, el diálogo,
// «Mis mazos» en Aprende y la práctica con el nombre del mazo. Base de desarrollo y alumno de
// pruebas; crea un mazo «Comida» y lo borra al final.
// Uso: node scripts/capturas-mazos.mjs <puerto> <antes|despues>
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [port = "3002", tag = "despues"] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const out = "D:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const shot = (page, name) => page.screenshot({ path: `${out}/${name}-${tag}.png` }).then(() => console.log(`${name}-${tag}.png`));

async function context(width, colorScheme) {
  const mobile = width < 600;
  return browser.newContext({ storageState: "D:/reposGIT/chinese-lesson/tests/.auth-dev/alumno.json", viewport: { width, height: mobile ? 844 : 900 }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile, colorScheme, reducedMotion: "reduce", serviceWorkers: "block" });
}
async function select(page, n) {
  await page.goto(`${base}/aprende/hsk/1`, { waitUntil: "load", timeout: 120_000 });
  await page.getByRole("button", { name: "Seleccionar palabras" }).click();
  const tiles = page.locator("[data-word-tile]");
  for (let i = 0; i < n; i++) await tiles.nth(i).click();
}

for (const [width, scheme, suffix] of [[390, "light", "390"], [390, "dark", "390-oscuro"], [1366, "light", "1366"]]) {
  const ctx = await context(width, scheme);
  const page = await ctx.newPage();
  await select(page, 5);
  await page.waitForTimeout(400);
  await shot(page, `30-mazos-seleccion-${suffix}`);
  if (tag === "despues") {
    await page.getByRole("button", { name: "Guardar", exact: true }).click();
    await page.getByLabel("Nuevo mazo").waitFor();
    await shot(page, `31-mazos-guardar-${suffix}`);
    if (suffix === "390") {
      await page.getByLabel("Nuevo mazo").fill("Comida");
      await page.getByRole("button", { name: "Crear" }).click();
      await page.getByText("Guardado en «Comida»").waitFor({ timeout: 20_000 });
      await shot(page, `32-mazos-guardado-${suffix}`);
      await page.getByRole("button", { name: "Seguir eligiendo" }).click();
      // Sumar dos más al mismo mazo.
      await page.getByRole("button", { name: "Seleccionar palabras" }).click();
      for (const i of [5, 6]) await page.locator("[data-word-tile]").nth(i).click();
      await page.getByRole("button", { name: "Guardar", exact: true }).click();
      await page.getByRole("button", { name: /^Comida/ }).click();
      await page.getByText("Se sumaron 2 palabras.").waitFor({ timeout: 20_000 });
      await page.keyboard.press("Escape");
    }
  }
  await page.goto(`${base}/aprende#mazos`, { waitUntil: "load", timeout: 120_000 });
  await page.locator("[aria-labelledby=learn-library]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.locator("[aria-labelledby=learn-library]").screenshot({ path: `${out}/33-mazos-biblioteca-${suffix}-${tag}.png` });
  console.log(`33-mazos-biblioteca-${suffix}-${tag}.png`);
  await ctx.close();
}

if (tag === "despues") {
  const ctx = await context(390, "light");
  const page = await ctx.newPage();
  await page.goto(`${base}/aprende#mazos`, { waitUntil: "load", timeout: 120_000 });
  await page.getByRole("link", { name: /Comida/ }).click();
  await page.waitForURL(/repaso=mazo/, { timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 90_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  await shot(page, "34-mazos-practica-390");
  await page.goto(`${base}/aprende#mazos`, { waitUntil: "load", timeout: 120_000 });
  await page.getByRole("button", { name: "Editar Comida" }).click();
  await shot(page, "35-mazos-editar-390");
  await page.getByRole("button", { name: "Borrar mazo" }).click();
  await page.getByText("¿Borrar «Comida»?").waitFor();
  await shot(page, "36-mazos-borrar-390");
  await page.getByRole("button", { name: "Borrar mazo" }).click();
  await page.getByText("Elige palabras en el rastreador HSK").waitFor({ timeout: 20_000 });
  console.log("mazo borrado");
  await ctx.close();
}
await browser.close();
