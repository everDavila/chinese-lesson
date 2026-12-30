// El resumen de práctica como página de cuaderno (D30): recorre los ejercicios hasta el final y comprueba, en
// varios anchos, que nada se sale ni se corta, que los botones miden lo suyo y que cada fila dice su estado.
// Uso: node --experimental-strip-types tests/scripts/resumen-cuaderno.mjs antes|despues [puerto] [carpeta] [estados]
//   MOTOR=webkit para probar con el motor de Safari. Con «antes» solo captura.
// Sin sesión ni base: usa /lab/xiaomo/pilot.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";
import { splitMeaning } from "../../src/lib/choose-text.ts";
import { benchLongLesson } from "../../src/lib/xiaomo-bench-sample.ts";

const [mode = "despues", port = "3000", out, only] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const WORDS = benchLongLesson().items.map(({ word }) => ({ hanzi: word.hanzi, main: splitMeaning(word.senses[0].meaning.es).main }));
const TITLE = "¡Práctica completada!";
const MISS = ["不好意思", "认识", "位"];

/** Responde la pregunta de «Elegir» que hay en pantalla. */
async function choose(page, wrong) {
  await page.locator(".cua-opt:enabled").first().waitFor();
  const seen = await page.evaluate(() => ({ cells: document.querySelector(".cua-stage .cua-row")?.textContent, mean: document.querySelector("[data-testid=meaning]")?.textContent }));
  const word = WORDS.find((w) => (seen.cells ? w.hanzi === seen.cells : w.main === seen.mean));
  const texts = await page.locator(".cua-opt").evaluateAll((l) => l.map((b) => b.querySelector(".cua-main, .cua-hanzi").textContent));
  const answer = texts.indexOf(seen.cells ? word.main : word.hanzi);
  await page.locator(".cua-opt").nth(wrong(word.hanzi) ? (answer ? 0 : 1) : answer).click();
  await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
}
const done = (page) => page.getByRole("heading", { name: TITLE });
const chooseAll = (missed) => async (page) => { for (let i = 0; i < WORDS.length; i++) await choose(page, (h) => missed.includes(h)); };
const first = (pick) => async (page) => {
  for (let i = 0; i < 40 && !(await done(page).count()); i++) {
    await pick(page);
    await page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ }).click();
  }
};
const option = first((page) => page.locator("main ul li button").first().click());
const order = first(async (page) => {
  while (await page.getByRole("button", { name: /^Poner / }).count()) await page.getByRole("button", { name: /^Poner / }).first().click();
  await page.getByRole("button", { name: "Comprobar" }).click();
});
const tones = first(async (page) => {
  await page.locator(".ton-keys").waitFor();
  for (let n = await page.locator(".ton-work .pin-syl").count(); n > 0; n--) await page.locator(".ton-keys button").first().click();
  if (await page.getByRole("button", { name: "Comprobar" }).count()) await page.getByRole("button", { name: "Comprobar" }).click();
});
const STATES = {
  reforzar: ["elegir-largas", chooseAll(MISS)],
  reforzada: ["elegir-largas", async (page) => {
    await chooseAll(MISS)(page);
    await page.getByRole("button", { name: "Reforzar 3 palabras" }).click();
    for (let i = 0; i < 3; i++) await choose(page, (h) => h === "位");
  }],
  perfecta: ["elegir-largas", chooseAll([])],
  floja: ["elegir-largas", chooseAll(WORDS.slice(1).map((w) => w.hanzi))],
  una: ["elegir-largas", chooseAll(["不好意思"])],
  diez: ["oir", option],
  frases: ["ordenar", order],
  sonidos: ["sonidos", option],
  tonos: ["tonos", tones],
};

const measure = (page) => page.evaluate(() => {
  const bad = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth) bad.push(`desborde: ${root.scrollWidth} en ${innerWidth}`);
  for (const row of document.querySelectorAll(".fin-row")) {
    const box = row.getBoundingClientRect();
    const name = row.textContent;
    if (row.tagName === "BUTTON" && box.height < 48) bad.push(`fila de ${Math.round(box.height)} px: ${name}`);
    if (!/Reforzar|Recuperada|Correcta/.test(name)) bad.push(`sin estado: ${name}`);
    for (const el of row.querySelectorAll(".cua-cell, .fin-text, .fin-text *")) {
      if (el.closest(".sr-only")) continue;
      const r = el.getBoundingClientRect();
      if (r.right > box.right + 1 || r.left < box.left - 2 || r.bottom > box.bottom + 2 || r.top < box.top - 2) bad.push(`se sale «${el.textContent}» en ${name}`);
    }
    const text = row.querySelector(".fin-text");
    if (text.scrollWidth > text.clientWidth + 1) bad.push(`texto cortado: ${name}`);
  }
  // La cara de Xiaomo sale de lo que ya está bien (D51), contando lo recuperado.
  const [rows, waiting] = [document.querySelectorAll(".fin-row").length, [...document.querySelectorAll(".fin-row")].filter((r) => r.textContent.includes("Reforzar")).length];
  const share = (rows - waiting) / rows;
  const wanted = share === 1 ? (document.querySelector("[data-status]")?.textContent === "Recuperada" ? "recovered" : "all") : share === 0 ? "none" : share >= 0.7 ? "most" : share >= 0.4 ? "half" : "few";
  const mood = document.querySelector(".fin-xm")?.dataset.mood;
  if (mood !== wanted || !document.querySelector(".fin-xm img")) bad.push(`Xiaomo pone «${mood}» y toca «${wanted}» (${rows - waiting} de ${rows})`);
  const bar = [...document.querySelectorAll(".fin-bar > *")].map((b) => b.getBoundingClientRect());
  if (!bar.length || bar[0].height < 48 || bar.some((b) => b.height < 44)) bad.push(`botones: ${bar.map((b) => b.height)}`);
  for (const a of document.querySelectorAll(".fin-more a")) if (a.getBoundingClientRect().height < 44) bad.push(`enlace bajo: ${a.textContent}`);
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;
const jobs = Object.entries(STATES).filter(([s]) => !only || only.split(",").includes(s));
await Promise.all(jobs.flatMap((job) => [[320, 360, 390], [1280, 768, 1024]].map((widths) => [...job, widths])).map(async ([state, [p, play], widths]) => {
  const context = await browser.newContext({ viewport: { width: widths.at(widths[0] === 1280 ? 0 : -1), height: 844 }, reducedMotion: "reduce", deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  page.on("pageerror", (e) => problems.push(`${state}: ${e.message}`));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${p}`, { waitUntil: "networkidle" });
  await play(page);
  await done(page).waitFor();
  for (const width of widths) for (const theme of ["claro", "oscuro"]) {
    await page.emulateMedia({ colorScheme: theme === "oscuro" ? "dark" : "light", reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: width < 500 ? 844 : 800 });
    await page.waitForTimeout(250);
    if (mode !== "antes" && theme === "claro") { checked++; for (const b of await measure(page)) problems.push(`${state} ${width}: ${b}`); }
    if (out && [360, 390, 1280].includes(width)) {
      // La ventana, tan alta como la página: así los botones fijos salen al pie y no a media lista.
      await page.setViewportSize({ width, height: Math.max(width < 500 ? 844 : 800, await page.evaluate(() => document.documentElement.scrollHeight)) });
      await page.mouse.move(0, 0);
      await page.screenshot({ path: path.join(out, `resumen-${mode}-${state}-${width}-${theme}.png`), style: "nextjs-portal { display: none }" });
    }
  }
  await context.close();
}));
await browser.close();
console.log(problems.length ? problems.join("\n") : `Bien: ${checked} pantallas comprobadas.`);
process.exit(problems.length ? 1 : 0);
