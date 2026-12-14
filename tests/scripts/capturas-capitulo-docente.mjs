// Capturas de Lecturas con sesión de la docente (tests/.auth/laoshi.json, fuera de git).
// Uso: node tests/scripts/capturas-capitulo-docente.mjs [base]
// Difumina el bloque con el nombre de la cuenta.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const dir = "bitacora-capturas/2026-12-14";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const shots = [["tonos", 390], ["tonos", 1024], ["tonos", 1440], ["", 1440], ["", 390]];
let i = 70;
for (const [slug, w] of shots) {
  const ctx = await browser.newContext({ storageState: "tests/.auth/laoshi.json", viewport: { width: w, height: w > 500 ? 900 : 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${base}/es/aprende${slug ? `/${slug}` : ""}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("header *, aside *, nav *")) {
      if (el.children.length === 0 && /^(Docente|Profesora|Admin|Administrador[a]?)$/i.test(el.textContent?.trim() ?? "")) el.parentElement.style.filter = "blur(6px)";
    }
  });
  const info = await page.evaluate(() => ({
    url: location.pathname,
    h1s: [...document.querySelectorAll("h1")].map((h) => h.textContent),
    overflow: document.documentElement.scrollWidth - innerWidth,
    sheetBtn: !![...document.querySelectorAll("button")].find((b) => /\d+ \/ 10/.test(b.textContent ?? "") && b.getBoundingClientRect().height > 0),
    artW: document.querySelector("article")?.getBoundingClientRect().width,
  }));
  const name = `${dir}/${i++}-docente-${slug || "indice"}-${w}.png`;
  await page.screenshot({ path: name });
  await page.screenshot({ path: name.replace(".png", "-completa.png"), fullPage: true });
  console.log(name, JSON.stringify(info), "errores", errors.length, errors.slice(0, 2));
  await ctx.close();
}
await browser.close();
