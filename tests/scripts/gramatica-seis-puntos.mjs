// Resuelve bien, en /lab/gramatica-niveles, los ejercicios de los seis puntos de HSK 3 añadidos el
// 2026-12-28: los 9 que pregunta cada tema (su ejemplo y su error se enseñan en la ficha, y los de
// trazo no salen en esta pantalla). 390 px en claro, y una ficha en oscuro.
// Uso: node tests/scripts/gramatica-seis-puntos.mjs [puerto]
// Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/. No toca la base.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [port = "3081"] = process.argv.slice(2);
const url = `http://localhost:${port}/es/lab/gramatica-niveles`;
const IDS = ["zhiyou-cai", "weile", "dui-laishuo", "bi-geng", "zhe-accion", "qilai-xiaqu"];
const points = JSON.parse(readFileSync("contenido/gramatica/hsk-3.json", "utf8")).points;
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const dir = path.join(path.dirname(common), "bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
let fails = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "✓" : "✗"} ${msg}`);
  if (!cond) fails++;
};
const TYPE = { Ordena: "ordena", Elige: "elige", "Al revés": "al-reves", "Encuentra el error": "error", Transforma: "transforma", "Banco de palabras": "banco", "Escribe el hanzi": "traza" };

async function run(browser, id, scheme) {
  const point = points.find((p) => p.id === id);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const tag = scheme === "dark" ? "-oscuro" : "";
  const shot = async (name) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(dir, `gramatica-seis-${id}-${name}${tag}.png`), fullPage: name === "tema" });
  };
  const fits = async (what) => (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || ok(false, `${id} ${what}: se sale a lo ancho`);
  const button = (name) => page.getByRole("button", { name });
  await page.goto(`${url}#3-${id}`, { waitUntil: "networkidle" });
  ok(await page.getByRole("heading", { level: 1, name: point.title, exact: true }).isVisible(), `${id}: abre su ficha`);
  await fits("ficha");
  await shot("tema");
  if (scheme === "dark") return ctx.close();
  const total = Number((await button(/^Practicar \d+ ejercicios$/).textContent()).match(/\d+/)[0]);
  const seen = {};
  const done = new Set();
  // El ejemplo (ordena-2) y el error (error-1) ya se enseñan en la ficha: la práctica no los repite.
  const playable = point.items.filter((i) => i.type !== "traza" && !["ordena-2", "error-1"].some((s) => i.id === `${id}-${s}`));
  await button(/^Practicar \d+/).click();
  const left = new Set(playable);
  for (let q = 0; q < total; q++) {
    const label = (await page.locator("main p").filter({ hasText: /Gramática · HSK \d ·/ }).first().textContent()).split("·").pop().trim();
    const type = TYPE[label];
    const main = await page.locator("main").innerText();
    // «Al revés» se reconoce por el chino; los demás, por su español.
    const item = [...left].find((i) => i.type === type && (type === "al-reves" ? main.includes(i.pieces.join("") + i.end) : main.includes((i.sentences?.[0] ?? i.from ?? i).es)));
    if (!item) { ok(false, `${id}: no reconozco el ejercicio «${label}»`); break; }
    left.delete(item);
    done.add(item.id);
    const first = !seen[type];
    seen[type] = (seen[type] ?? 0) + 1;
    await fits(item.id);
    if (type === "ordena" || type === "transforma") {
      for (const z of item.answers[0]) await page.getByRole("button", { name: `Poner ${z}`, exact: true }).first().click();
      await button("Comprobar").click();
    } else if (type === "elige") await page.locator("main ul li button").filter({ hasText: new RegExp(`${item.pieces[item.gap]}$`) }).click();
    else if (type === "al-reves") await page.getByRole("button", { name: item.es, exact: true }).click();
    else if (type === "error") await page.locator('[aria-label="Frase con un error"] button').nth(item.error.index).click();
    else if (type === "banco") {
      for (const s of item.sentences) await page.getByRole("button", { name: `Poner ${s.pieces[s.gap]}`, exact: true }).click();
      await button("Comprobar").click();
    }
    await fits(`${item.id} respondida`);
    if (first && id === "zhiyou-cai") await shot(type);
    await button(/^(Siguiente|Terminar)$/).click();
  }
  const clean = await page.getByText(`${total} de ${total} a la primera`).isVisible();
  ok(clean, `${id}: la app da por buenas todas las respuestas`);
  ok(done.size === playable.length, `${id}: resueltos ${done.size} de ${playable.length}`);
  ok(errors.length === 0, `${id}: sin errores de página${errors.length ? `: ${errors[0].slice(0, 200)}` : ""}`);
  await ctx.close();
}

const browser = await chromium.launch();
const jobs = [...IDS.map((id) => [id, "light"]), ["bi-geng", "dark"]];
const next = async () => {
  for (let j = jobs.shift(); j; j = jobs.shift()) await run(browser, ...j).catch((e) => ok(false, `${j}: ${e.message.slice(0, 400)}`));
};
await Promise.all([next(), next(), next()]);
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exit(fails ? 1 : 0);
