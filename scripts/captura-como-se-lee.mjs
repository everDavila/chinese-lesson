// Captura «¿Cómo se lee?» (/lab/sonidos, sin sesión) a 390 px: las dos direcciones, acierto,
// fallo, cierre y una pregunta en oscuro. Comprueba además que no se pide audio antes de elegir.
// Uso: node scripts/captura-como-se-lee.mjs [puerto] [carpeta-de-salida]
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3016";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-13";
const url = `http://localhost:${port}/es/lab/sonidos`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
const audio = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("request", (r) => r.url().includes("/audio/azure/") && audio.push(r.url()));
await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });

const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const title = () => page.locator("h1").first().innerText();
const seen = { pinyin: false, hanzi: false, bien: false, mal: false };
let audioAntesDeElegir = 0;

for (let i = 0; i < 30; i++) {
  if (await page.getByText("leídas bien a la primera").count()) break;
  const t = await title();
  const dir = t.includes("Encuentra") ? "pinyin" : "hanzi";
  if (!seen[dir]) {
    await shot(dir === "pinyin" ? "30-como-se-lee-pinyin-a-hanzi" : "31-como-se-lee-hanzi-a-pinyin");
    seen[dir] = true;
  }
  audioAntesDeElegir += audio.length;
  audio.length = 0;
  // Para ver un fallo, la primera vez se elige la última opción; después, la primera.
  const options = page.locator("main ul button");
  await options.nth(seen.mal ? 0 : 3).click();
  await page.waitForTimeout(300);
  const wrong = (await page.getByText("Elegiste", { exact: true }).count()) > 0;
  if (wrong && !seen.mal) {
    await shot("33-como-se-lee-fallo");
    seen.mal = true;
  } else if (!wrong && !seen.bien) {
    await shot("32-como-se-lee-acierto");
    seen.bien = true;
  }
  audio.length = 0;
  await page.getByRole("button", { name: /Siguiente|Terminar/ }).click();
}
await page.waitForTimeout(500);
await shot("34-como-se-lee-cierre");
console.log("cierre:", await page.locator("h1").first().innerText());

await page.goto(url, { waitUntil: "networkidle" });
await page.evaluate(() => document.documentElement.classList.add("dark"));
await page.waitForTimeout(300);
await shot("35-como-se-lee-oscuro");

console.log("estados vistos:", seen);
console.log("audio pedido antes de elegir:", audioAntesDeElegir);
console.log("desbordamiento horizontal:", await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
console.log("errores de consola:", errors);
await browser.close();
