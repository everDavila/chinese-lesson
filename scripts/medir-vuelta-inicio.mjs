// Mide la vuelta al inicio desde otra pantalla (Aprende): cuánto tarda en verse «Hoy te toca» y si las cifras
// se marcan como «calculando» cuando hubo práctica. Solo lee: la «práctica» se simula anotando
// el aviso en localStorage, sin guardar nada en la base.
// Uso: node scripts/medir-vuelta-inicio.mjs <base> [sesión] [capturas: prefijo]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [base = "http://localhost:3000", sesion = "tests/.auth/alumno.json", capturas = ""] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(readFileSync(sesion, "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(`${base}/es`, { waitUntil: "load", timeout: 120000 });
await page.locator("#today-title").waitFor({ timeout: 60000 });

async function vuelta(etiqueta, conPractica) {
  await page.locator('a[href="/es/aprende"]:visible').first().click();
  await page.waitForURL(/aprende/, { timeout: 30000 });
  await page.waitForTimeout(1500);
  if (conPractica) await page.evaluate(() => localStorage.setItem("renshi:inicio-cambio", String(Date.now())));
  const t0 = Date.now();
  await page.locator('a[href="/es"]:visible').first().click();
  await page.locator("#today-title").waitFor({ timeout: 30000 });
  const visible = Date.now() - t0;
  const recalc = await page.locator("[data-recalc]").getAttribute("data-recalc");
  if (capturas && conPractica) await page.screenshot({ path: `${dir}/${capturas}-calculando.png` });
  let fin = visible;
  if (recalc === "true") {
    await page.locator('[data-recalc="false"]').waitFor({ timeout: 30000 });
    fin = Date.now() - t0;
    if (capturas) await page.screenshot({ path: `${dir}/${capturas}-al-dia.png` });
  }
  console.log(`${etiqueta}: inicio visible ${visible} ms · calculando=${recalc} · cifras al día ${fin} ms`);
}

for (let i = 1; i <= 3; i++) await vuelta(`sin práctica #${i}`, false);
for (let i = 1; i <= 3; i++) await vuelta(`con práctica #${i}`, true);
await browser.close();
