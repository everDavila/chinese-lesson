// Captura «¿Cómo se lee?» ya respondida (acierto y fallo) en el banco /lab/xiaomo/pilot?p=sonidos,
// a 390 px y en página completa, para ver la oración de ejemplo tras responder.
// Uso: node scripts/capturas-oracion-sonidos.mjs <etiqueta> [puerto] [oscuro]
import { chromium } from "@playwright/test";
import fs from "fs";

const tag = process.argv[2] ?? "antes";
const port = process.argv[3] ?? "3000";
const dark = process.argv[4] === "oscuro";
const out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-26";
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
for (const [want, num] of [["bien", "01"], ["mal", "02"]]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=sonidos`, { waitUntil: "networkidle", timeout: 180000 });
  if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
  let found = false;
  for (let q = 0; q < 8 && !found; q++) {
    // Prueba la primera opción: si da lo que se busca, captura; si no, sigue.
    await page.locator("main ul li button").first().click();
    await page.waitForTimeout(400);
    const right = await page.getByText("Bien leído.").isVisible();
    if ((want === "bien") === right) found = true;
    else await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  const file = `${out}/${num}-sonidos-${want}${dark ? "-oscuro" : ""}-${tag}`;
  await page.screenshot({ path: `${file}.png` });
  await page.screenshot({ path: `${file}-completa.png`, fullPage: true });
  console.log(want, found ? "ok" : "NO ENCONTRADO", "| errores:", errors.length);
  await page.close();
}
await browser.close();
