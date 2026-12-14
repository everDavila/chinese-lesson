// Capturas de Lecturas con sesión de alumno (tests/.auth/alumno.json, fuera de git).
// Uso: node tests/scripts/capturas-capitulo-alumno.mjs [base]
// Difumina el nombre del alumno (cabecera del marco).
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const dir = "bitacora-capturas/2026-12-14";
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const shots = [["tonos", 390], ["tonos", 1024], ["tonos", 1440], ["pictogramas", 390], ["que-es-saber-chino", 390], ["", 390]];
let i = 60;
for (const [slug, w] of shots) {
  const ctx = await browser.newContext({ storageState: "tests/.auth/alumno.json", viewport: { width: w, height: w > 500 ? 900 : 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${base}/es/aprende${slug ? `/${slug}` : ""}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  // Difumina nombres: cualquier elemento cuyo texto coincide con el nombre visible del alumno.
  await page.evaluate(() => {
    // El nombre va junto al rol («Alumno»): se difumina el bloque que los contiene.
    for (const el of document.querySelectorAll("header *, aside *")) {
      if (el.children.length === 0 && el.textContent?.trim() === "Alumno") el.parentElement.style.filter = "blur(6px)";
    }
  });
  const info = await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => /\d+ \/ 10/.test(b.textContent ?? ""));
    const nav = document.querySelector("nav[class*='fixed'], [class*='bottom-0'][class*='fixed']");
    const r = (el) => (el ? el.getBoundingClientRect() : null);
    const practice = [...document.querySelectorAll("a")].filter((a) => /estudiante\?/.test(a.getAttribute("href") ?? "")).map((a) => a.getAttribute("href"));
    return { url: location.pathname, btn: r(btn)?.bottom, navTop: r(nav)?.top, practice, overflow: document.documentElement.scrollWidth - innerWidth, h1: document.querySelector("h1")?.textContent };
  });
  const name = `${dir}/${i++}-alumno-${slug || "indice"}-${w}.png`;
  await page.screenshot({ path: name, fullPage: false });
  await page.screenshot({ path: name.replace(".png", "-completa.png"), fullPage: true });
  console.log(name, JSON.stringify(info), "errores", errors.length, errors.slice(0, 2));
  await ctx.close();
}
await browser.close();
