// Portada de estudiantes, sin sesión: primera pantalla y página completa a 360, 390, 768 y 1280
// (claro), y qué hace hoy cada elemento del hero (destino del botón, enlaces, tarjetas).
// Uso: node scripts/capturas-portada-hero.mjs [puerto] [prefijo] [carpeta-salida] [idioma]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3070";
const prefijo = process.argv[3] ?? "portada-hero";
const out = process.argv[4] ?? "bitacora-capturas/2026-12-10";
const locale = process.argv[5] ?? "es";
const browser = await chromium.launch();
const sizes = [["360", 360, 800, true], ["390", 390, 844, true], ["768", 768, 1024, true], ["1280", 1280, 900, false]];
for (const [nombre, width, height, movil] of sizes) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: movil && width < 700, hasTouch: movil, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "light"));
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/${locale}`, { waitUntil: "networkidle", timeout: 180_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const info = await page.evaluate(() => {
    const vis = (el) => { const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
    const h1 = document.querySelector("main h1");
    const hero = h1?.closest("section");
    const links = [...(hero?.querySelectorAll("a") ?? [])].map((a) => ({ text: a.textContent.trim(), href: a.getAttribute("href"), ...vis(a) }));
    const word = hero?.querySelector('[lang="zh-Hans"]');
    const cards = [...(hero?.nextElementSibling?.querySelectorAll("li") ?? [])].map((li) => ({ text: li.querySelector("p")?.textContent, link: li.querySelector("a")?.getAttribute("href") ?? null }));
    return { h1: h1 && vis(h1), links, word: word && vis(word), cards, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
  console.log(nombre, JSON.stringify(info));
  await page.screenshot({ path: `${out}/${prefijo}-pantalla-${nombre}.png` });
  await page.screenshot({ path: `${out}/${prefijo}-completa-${nombre}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
