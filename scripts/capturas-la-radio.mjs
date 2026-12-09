// La radio de Xiaomo (maqueta en /lab/la-radio) a 360x640: la página del lab, la portada de la
// maqueta, la ronda y el cambio a nivel 2. Uso: node scripts/capturas-la-radio.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-09";
const browser = await chromium.launch();
const errores = [];
async function nueva(theme) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  page.on("pageerror", (e) => errores.push(String(e)));
  return page;
}
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// 1) La página de /lab con la franja, el iframe y la historia.
let page = await nueva("dark");
await page.goto(`http://localhost:${port}/es/lab/la-radio`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
await page.waitForTimeout(2500);
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
await page.screenshot({ path: `${out}/09-lab-la-radio-360.png` });
await page.screenshot({ path: `${out}/10-lab-la-radio-historia-360.png`, fullPage: true });
console.log("lab, desborde horizontal:", await overflow(page));

// 2) La maqueta suelta: portada, ronda (nivel 1 con un trazo bien hecho) y nivel 2.
const PLANTILLA = { 1: [[0, .8], [1, .8]], 2: [[0, .35], [1, .8]], 3: [[0, .42], [.4, .08], [1, .66]], 4: [[0, .9], [1, .1]] };
const TONO = { "妈": 1, "爸": 4, "奶": 3, "孩": 2, "哥": 1, "姐": 3 };
const altura = (t, x) => { const p = PLANTILLA[t]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * ((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };
async function trazar(page, tono) {
  const b = await page.locator("#pad").boundingBox();
  const pt = (x) => [b.x + 16 + x * (b.width - 32), b.y + 26 + (1 - altura(tono, x)) * (b.height - 52)];
  await page.mouse.move(...pt(0)); await page.mouse.down();
  for (let k = 1; k <= 24; k++) await page.mouse.move(...pt(k / 24), { steps: 2 });
  await page.mouse.up();
}
const telefono = (p, n) => p.locator("#phone").screenshot({ path: `${out}/${n}-360.png` });
page = await nueva("dark");
await page.goto(`http://localhost:${port}/lab-estaticos/la-radio/maqueta.html`, { waitUntil: "networkidle", timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1500);
await telefono(page, "11-maqueta-portada");
console.log("maqueta, desborde horizontal:", await overflow(page));
await page.getByRole("button", { name: "Encender la radio" }).click();
await page.waitForTimeout(3500);
await telefono(page, "12-maqueta-ronda-nivel1");
const hanzi = await page.locator("#hz").innerText();
await trazar(page, TONO[hanzi]);
await page.waitForTimeout(600);
await telefono(page, "13-maqueta-acierto-nivel1");
console.log("carácter jugado:", hanzi, "| mensaje:", (await page.locator("#msg").innerText()).slice(0, 60));
await page.reload({ waitUntil: "networkidle" });
await page.getByRole("radio", { name: /Nivel 2/ }).click();
await telefono(page, "14-maqueta-portada-nivel2");
await page.getByRole("button", { name: "Encender la radio" }).click();
await page.waitForTimeout(3500);
await telefono(page, "15-maqueta-ronda-nivel2");
console.log("errores de consola:", errores.length ? errores : "ninguno");
await browser.close();
