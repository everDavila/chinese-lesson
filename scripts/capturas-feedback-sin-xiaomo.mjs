// Captura el feedback (acierto y fallo) de Elegir u Ordenar en el banco de pruebas
// /lab/xiaomo/pilot, a 390 px, para comparar antes y después del rediseño del feedback.
// Uso: node scripts/capturas-feedback-sin-xiaomo.mjs <elegir|ordenar> <etiqueta> [puerto] [carpeta] [oscuro]
import { chromium } from "@playwright/test";

const mode = process.argv[2] ?? "elegir";
const tag = process.argv[3] ?? "antes";
const port = process.argv[4] ?? "3000";
const out = process.argv[5] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-14";
const dark = process.argv[6] === "oscuro";
const url = `http://localhost:${port}/es/lab/xiaomo/pilot?p=${mode}`;
const num = { elegir: { mal: "01", bien: "02" }, ordenar: { mal: "03", bien: "04" } }[mode];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: dark ? "dark" : "light" });
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

const seen = { bien: false, mal: false };
await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
for (let i = 0; i < 16 && !(seen.bien && seen.mal); i++) {
  if (mode === "elegir") {
    await page.locator("main ul button").nth(seen.mal ? 1 : 0).click();
  } else {
    // Se tocan las piezas del banco en el orden en que aparecen (suele salir mal).
    const bank = page.getByRole("button", { name: /^Poner / });
    while (await bank.count()) await bank.first().click();
    await page.getByRole("button", { name: "Comprobar" }).click();
    // Un cuadro a media animación de «Era así», solo la primera vez.
    if (i === 0) {
      await page.waitForTimeout(550);
      await page.screenshot({ path: `${out}/${num.mal}-feedback-${mode}-movimiento${dark ? "-oscuro" : ""}-${tag}.png` });
    }
  }
  await page.waitForTimeout(2200);
  const status = await page.locator('[role="status"]').first().innerText().catch(() => "");
  const wrong = /No era|Era así|Era esta/.test(status);
  const key = wrong ? "mal" : "bien";
  if (!seen[key]) {
    await page.screenshot({ path: `${out}/${num[key]}-feedback-${mode}-${key}${dark ? "-oscuro" : ""}-${tag}.png` });
    seen[key] = true;
    // En Ordenar las piezas se tocan a ciegas: el acierto casi nunca sale, basta el fallo.
    if (mode === "ordenar") seen.bien = true;
    console.log(key, "→", status.split("\n")[0]);
  }
  await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  await page.waitForTimeout(300);
}
console.log("vistos:", seen, "errores:", errors);
await browser.close();
