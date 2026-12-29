// Comprueba que «atrás» cierra la tarjeta de Escritura hacia la lista (servidor ya levantado).
import { chromium } from "@playwright/test";
const port = process.env.PLAYWRIGHT_PORT ?? "3040";
const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
await page.goto(`http://localhost:${port}/es/lab/estudiante`);
await page.waitForSelector("ul button");
const estado = async () => ({
  ruta: new URL(page.url()).pathname,
  lista: (await page.locator("ul button").count()) > 0,
  lienzo: (await page.getByText("Modo de práctica").count()) > 0,
});
const o = { inicio: await estado() };
await page.locator("ul button").first().click();
await page.waitForTimeout(800);
o.trasAbrir = await estado();
await page.goBack();
await page.waitForTimeout(800);
o.trasAtras = await estado();
await page.locator("ul button").first().click();
await page.waitForTimeout(800);
await page.getByRole("button", { name: /Lista/ }).click();
await page.waitForTimeout(800);
o.trasBotonLista = await estado();
console.log(JSON.stringify(o, null, 1));
await browser.close();
