// Captura Elegir, Oír, Pinyin y Completar (12-13) ya respondidos (acierto y fallo) en el banco /lab/xiaomo/pilot?p=,
// a 390 px y en página completa, para ver la oración de ejemplo tras responder.
// Uso: node scripts/capturas-oracion-practicar.mjs <etiqueta> [puerto] [oscuro]
import { chromium } from "@playwright/test";
import fs from "fs";

const tag = process.argv[2] ?? "antes";
const port = process.argv[3] ?? "3000";
const dark = process.argv[4] === "oscuro";
const out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-26";
fs.mkdirSync(out, { recursive: true });

// Palabras del banco (src/lib/xiaomo-bench-sample.ts), para escribir bien el pinyin.
const PINYIN = { 茶: "chá", 喝: "hē", 水: "shuǐ", 书: "shū", 朋友: "péngyou" };

const browser = await chromium.launch();
let n = 3;
for (const game of ["elegir", "oir", "pinyin", "completar"]) {
  if (game === "completar") n = 12;
  for (const want of ["bien", "mal"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${game}`, { waitUntil: "networkidle", timeout: 180000 });
    if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"));
    let found = false;
    for (let q = 0; q < 8 && !found; q++) {
      if (game === "pinyin") {
        const hanzi = (await page.locator("main [lang='zh-Hans']").first().innerText()).replace(/\s/g, "");
        await page.locator("#pinyin-answer").fill(want === "bien" ? (PINYIN[hanzi] ?? "x") : "xx");
        await page.getByRole("button", { name: "Comprobar" }).click();
      } else {
        await page.locator("main ul li button").first().click();
      }
      await page.waitForTimeout(400);
      const right = await page.getByText("¡Bien!").isVisible();
      if ((want === "bien") === right) found = true;
      else await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
    const file = `${out}/${String(n++).padStart(2, "0")}-${game}-${want}${dark ? "-oscuro" : ""}-${tag}`;
    await page.screenshot({ path: `${file}.png` });
    await page.screenshot({ path: `${file}-completa.png`, fullPage: true });
    console.log(game, want, found ? "ok" : "NO ENCONTRADO", "| errores:", errors.length);
    await page.close();
  }
}
await browser.close();
