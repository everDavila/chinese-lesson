// Practicar con la sesión de alumno de prueba (tests/.auth/alumno.json): el selector con la
// dimensión Fonética y «¿Cómo se lee?» con HSK 2, ya respondido, a 390 px.
// Uso: node scripts/capturas-sonidos-practicar.mjs <etiqueta> [puerto] [solo-selector]
import { chromium } from "@playwright/test";
import fs from "fs";

const tag = process.argv[2] ?? "antes";
const port = process.argv[3] ?? "3000";
const onlyPicker = process.argv[4] === "solo-selector";
const out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-26";
fs.mkdirSync(out, { recursive: true });
const base = `http://localhost:${port}`;

const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: "tests/.auth/alumno.json", viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(`${base}/es/estudiante`, { waitUntil: "networkidle", timeout: 180000 });
const fon = page.getByText("Fonética").first();
await fon.scrollIntoViewIfNeeded();
await page.screenshot({ path: `${out}/09-practicar-selector-fonetica-${tag}.png` });
await page.screenshot({ path: `${out}/09-practicar-selector-fonetica-${tag}-completa.png`, fullPage: true });
if (!onlyPicker) {
  await page.goto(`${base}/es/estudiante?fuente=hsk-2&n=10&ejercicio=sonidos`, { waitUntil: "networkidle", timeout: 180000 });
  await page.screenshot({ path: `${out}/10-practicar-sonidos-hsk2-pregunta-${tag}.png` });
  await page.locator("main ul li button").first().click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/11-practicar-sonidos-hsk2-respondida-${tag}.png`, fullPage: true });
  console.log("oración:", await page.getByRole("region", { name: "En contexto" }).count());
}
console.log("url:", page.url(), "| errores:", errors.length, errors.slice(0, 3));
await browser.close();
