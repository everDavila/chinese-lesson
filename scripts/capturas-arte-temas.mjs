// Capturas y medición de contraste de la maqueta /lab/arte-temas (servidor ya levantado).
// Uso: node scripts/capturas-arte-temas.mjs <carpeta-de-salida> [puerto]
// El contraste se mide sobre píxeles reales: se oculta el texto de cada tarjeta, se fotografía el
// fondo que queda detrás (degradado + arte difuminado) y se compara el peor píxel con el color del texto.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const [dir = "bitacora-capturas/arte-temas", port = "3060"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
const page = await ctx.newPage();
await page.goto(`http://localhost:${port}/es/lab/arte-temas`, { waitUntil: "networkidle" });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.waitForTimeout(800);

const frames = page.locator("[data-frame]");
const total = await frames.count();
for (let i = 0; i < total; i++) { const f = frames.nth(i); const n = `${await f.getAttribute("data-vista")}-${await f.getAttribute("data-frame")}`; await f.screenshot({ path: `${dir}/${n}-360.png` }); }

// Colores de texto de cada tarjeta (a rgb vía canvas) y su caja de texto.
const cards = await page.evaluate(() => {
  const toRgb = (c) => { const x = document.createElement("canvas").getContext("2d"); x.fillStyle = "#000"; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  return [...document.querySelectorAll("[data-frame]")].flatMap((f, fi) =>
    [...f.querySelectorAll(".min-h-24")].map((card, ci) => {
      const col = card.querySelector(".z-10"), r = col.getBoundingClientRect();
      const title = col.querySelector("span.text-lg"), small = col.querySelector("span.text-sm");
      return { frame: f.dataset.frame, vista: f.dataset.vista, fi, ci, title: card.querySelector(".text-lg")?.textContent, rect: { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }, fg: toRgb(getComputedStyle(title).color), muted: toRgb(getComputedStyle(small).color) };
    }));
});
await page.addStyleTag({ content: "[data-frame] .z-10{opacity:0!important}" });
const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const out = [];
const worstUnder = async (rect, fg) => {
  const png = await page.screenshot({ clip: rect });
  const px = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
    const x = cv.getContext("2d"); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, cv.width, cv.height).data, L = [];
    for (let i = 0; i < d.length; i += 4) L.push([d[i], d[i + 1], d[i + 2]]);
    return L;
  }, png.toString("base64"));
  const lf = lum(fg);
  let min = 99;
  for (const p of px) { const lp = lum(p), r = (Math.max(lf, lp) + 0.05) / (Math.min(lf, lp) + 0.05); if (r < min) min = r; }
  return +min.toFixed(2);
};
for (const c of cards) {
  if (c.vista === "hoy") continue; // «hoy» no lleva arte
  const card = page.locator("[data-frame]").nth(c.fi).locator(".min-h-24").nth(c.ci);
  await card.scrollIntoViewIfNeeded();
  // Cajas reales del texto (no de toda la columna): el contraste importa bajo las letras.
  const boxes = await card.evaluate((el) => {
    const col = el.querySelector(".z-10"), span = (s) => { const r = document.createRange(); r.selectNodeContents(s); const b = r.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
    return { title: span(col.querySelector("span.text-lg")), small: span(col.querySelector("span.text-sm")) };
  });
  out.push({ vista: c.vista, marco: c.frame, tarjeta: c.title, titulo: await worstUnder(boxes.title, c.fg), secundario: await worstUnder(boxes.small, c.muted) });
}
console.table(out);
const peor = (k) => Math.min(...out.map((o) => o[k]));
console.log(JSON.stringify({ peorTitulo: peor("titulo"), peorSecundario: peor("secundario"), minimoWCAG: 4.5 }));
await browser.close();
