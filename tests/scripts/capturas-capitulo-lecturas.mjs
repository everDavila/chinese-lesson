// Capturas del capítulo de Lecturas como artículo (índice lateral, hoja en el celular).
// Uso: node tests/scripts/capturas-capitulo-lecturas.mjs <base> <prefijo>
//   base: http://localhost:3000 o https://renshi.davila.uno ; prefijo: antes | despues
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3000";
const tag = process.argv[3] ?? "despues";
const dir = "bitacora-capturas/2026-12-14";
mkdirSync(dir, { recursive: true });
const shots = [
  ["tonos", 1440, false], ["tonos", 390, false], ["tonos", 390, true],
  ["pictogramas", 390, false], ["que-es-saber-chino", 1440, false],
];
const browser = await chromium.launch();
let i = 50;
for (const [slug, w, dark] of shots) {
  const page = await browser.newPage({ viewport: { width: w, height: w > 500 ? 900 : 844 }, colorScheme: dark ? "dark" : "light" });
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${base}/es/aprende/${slug}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const name = `${dir}/${i++}-capitulo-${slug}-${w}${dark ? "-oscuro" : ""}-${tag}.png`;
  await page.screenshot({ path: name, fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(name, "desborde", overflow, "errores", errors.length, errors.slice(0, 2));
  if (w < 500 && !dark && slug === "tonos" && tag === "despues") {
    const btn = page.getByRole("button", { name: /índice/i });
    if (await btn.count()) {
      await btn.click();
      await page.waitForTimeout(400);
      const s = `${dir}/${i++}-capitulo-hoja-indice-390-${tag}.png`;
      await page.screenshot({ path: s });
      console.log(s);
    }
  }
  await page.close();
}
await browser.close();
