// Captura el fallo de Completar, Oír y Pinyin en el banco /lab/xiaomo/pilot a 390 px,
// para comparar el feedback antes y después de llevar la respuesta al contenido.
// Uso: node scripts/capturas-feedback-migracion.mjs <etiqueta> [puerto] [oscuro]
import { chromium } from "@playwright/test";
import fs from "fs";

const tag = process.argv[2] ?? "antes";
const port = process.argv[3] ?? "3000";
const dark = process.argv[4] === "oscuro";
const out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-23";
fs.mkdirSync(out, { recursive: true });
const games = [
  ["completar", "01"],
  ["oir", "02"],
  ["pinyin", "03"],
];

const browser = await chromium.launch();
for (const [game, num] of games) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${game}`, { waitUntil: "networkidle", timeout: 120000 });
  if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
  const panel = page.locator('[role="status"]').last();
  let title = "";
  for (let i = 0; i < 6; i++) {
    if (game === "pinyin") {
      const input = page.locator("main input").first();
      await input.fill("zzz");
      await input.press("Enter");
    } else {
      await page.locator("main ul button").nth(i % 3).click();
    }
    await page.waitForTimeout(400);
    title = (await panel.locator("p").first().textContent()) ?? "";
    if (!/¡Bien!/.test(title)) break;
    await page.getByRole("button", { name: /Siguiente|Terminar/ }).click();
    await page.waitForTimeout(300);
  }
  const file = `${out}/${num}-feedback-${game}-mal${dark ? "-oscuro" : ""}-${tag}.png`;
  await page.screenshot({ path: file });
  console.log(game, "→", title, "| errores:", errors.length, "|", file.split("/").pop());
  await page.close();
}
await browser.close();
