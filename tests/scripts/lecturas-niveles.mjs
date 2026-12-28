// Entrada por niveles de /es/lab/lee-un-texto (sin sesión): elegir nivel, abrir un texto, salir, Atrás, terminar,
// seguir con el siguiente y el avance guardado. Captura cada pantalla.
// Uso: node tests/scripts/lecturas-niveles.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3084";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const url = `http://localhost:${port}/es/lab/lee-un-texto`;
const { texts } = JSON.parse(readFileSync("contenido/lecturas/muestra.json", "utf8"));
const [tea, second] = texts.filter((t) => t.level === 2);
let fails = 0;

async function run(browser, width, scheme) {
  const tag = `${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ok = (cond, text) => { if (!cond) fails++; console.log(`${cond ? "✓" : "✗"} ${tag}: ${text}`); };
  const ctx = await browser.newContext({ viewport: { width, height: width > 1000 ? 768 : 844 }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => localStorage.setItem("theme", s), scheme);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name, fullPage = false) => {
    if (fullPage) await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/lecturas-niveles-${name}-${tag}.png`, fullPage });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nada se sale a lo ancho`);
  };
  const list = page.getByRole("heading", { level: 1, name: "Lecturas" });
  const text = page.getByRole("heading", { level: 1, name: "Lee el texto" });
  const end = page.getByRole("heading", { level: 1, name: "¡Texto terminado!" });
  const button = (name) => page.getByRole("button", { name });
  const link = (name) => page.getByRole("link", { name });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("renshi:lab-lecturas") ?? "null"));
  /** Contesta las tres preguntas; `wrong`, cuántas falla. */
  const answer = async (t, wrong = 0) => {
    await button("Ir a las preguntas").click();
    for (const [i, q] of t.questions.entries()) {
      await page.locator("main ul button").nth((q.answer + (i < wrong ? 1 : 0)) % 3).click();
      await button(/^(Siguiente|Terminar)$/).click();
    }
    await end.waitFor();
  };

  await page.goto(url, { waitUntil: "networkidle" });
  ok((await button(/^HSK 1/).textContent()).includes("0 de 5"), "sin avance al empezar");
  ok((await page.locator("main ul a").count()) === 5, "cinco textos en el nivel");
  await shot("lista", true);
  await button(/^HSK 2/).click();
  await page.evaluate(() => scrollTo(0, 120));
  const y = await page.evaluate(() => scrollY);
  await link(/^奶奶的红茶/).click();
  await text.waitFor();
  ok(page.url().endsWith(`?texto=${tea.id}`), "cada texto tiene su dirección");
  ok(await page.getByText("Miraste").count() === 0 && (await page.evaluate(() => scrollY)) === 0, "el texto empieza desde arriba");
  await page.waitForTimeout(300);
  await shot("texto");
  await page.goBack();
  await list.waitFor();
  await page.waitForTimeout(300);
  ok((await button(/^HSK 2/).getAttribute("aria-pressed")) === "true" && Math.abs((await page.evaluate(() => scrollY)) - y) < 5, "Atrás vuelve a la lista de HSK 2, a la misma altura");

  await link(/^奶奶的红茶/).click();
  await button("Ir a las preguntas").click();
  await button("Salir").click();
  await list.waitFor();
  ok(!(await saved()).progress[tea.id], "«Salir» vuelve a la lista; a medias no cuenta");
  await link(/^奶奶的红茶/).click();
  await text.waitFor();
  ok(await button("Ir a las preguntas").isVisible(), "al reabrirlo empieza de cero");
  await answer(tea, 1);
  ok((await saved()).progress[tea.id].join("/") === "2/3", "al terminar guarda 2 de 3");
  ok(await page.getByRole("region", { name: "Sigue con" }).getByText(second.title).isVisible(), "propone el que sigue en el nivel");
  await shot("final");
  await link("Leer el siguiente").click();
  await page.getByRole("heading", { name: second.title }).waitFor();
  await text.waitFor();
  await answer(second);
  await page.goBack();
  await list.waitFor();
  ok((await button(/^HSK 2/).textContent()).includes("2 de 5"), "Atrás después de dos textos seguidos lleva a la lista");
  await link(new RegExp(`^${second.title}`)).click();
  await text.waitFor();
  ok(!(await end.isVisible()), "reabrir un texto terminado no muestra el final de antes");
  await button("Salir").click();
  await list.waitFor();
  await page.reload({ waitUntil: "networkidle" });
  ok(await link(/奶奶的红茶.*2 de 3/s).isVisible(), "el avance sigue al recargar");
  await shot("lista-avance", true);
  // Todo leído menos el último de HSK 3: desde HSK 2 se propone ese; al terminarlo no queda otro.
  const last = texts.at(-1);
  await page.evaluate((ids) => localStorage.setItem("renshi:lab-lecturas", JSON.stringify({ level: 2, progress: Object.fromEntries(ids.map((id) => [id, [3, 3]])) })), texts.slice(0, -1).map((t) => t.id));
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("region", { name: "Sigue con" }).getByText(last.title).waitFor();
  await link("Leer").click();
  await text.waitFor();
  await answer(last);
  ok(!(await link("Leer el siguiente").count()), "con todo leído no propone otro");
  await button("Todos los textos").click();
  await list.waitFor();
  ok(await page.getByRole("region", { name: "Vuelve a leer" }).isVisible(), "y la lista propone releer");

  // Enlace directo: sin lista en el historial, «Salir» la pone.
  const direct = await ctx.newPage();
  await direct.goto(`${url}?texto=${texts[0].id}`, { waitUntil: "networkidle" });
  await direct.getByRole("button", { name: "Salir" }).click();
  await direct.getByRole("heading", { level: 1, name: "Lecturas" }).waitFor();
  ok((await direct.getByRole("button", { name: /^HSK 1/ }).getAttribute("aria-pressed")) === "true", "desde un enlace directo, «Salir» va a la lista de su nivel");
  await direct.goto(`${url}?texto=no-existe`, { waitUntil: "networkidle" });
  ok(await direct.getByRole("heading", { level: 1, name: "Lecturas" }).isVisible(), "un texto que no existe lleva a la lista");
  ok(!errors.length, `sin errores de página${errors.length ? `: ${errors[0].slice(0, 300)}` : ""}`);
  await ctx.close();
}

/** Cada texto entero, en un celular bajo: cabe con pinyin, las respuestas son las del archivo y se resalta su trozo. */
async function readAll(browser) {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(15_000);
  for (const t of texts) {
    const bad = [];
    const fits = async (at) => (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || bad.push(`${at} se sale a lo ancho`);
    await page.goto(`${url}?texto=${t.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Mostrar pinyin" }).click();
    await fits("texto con pinyin");
    if (t.status === "draft") await page.screenshot({ path: `${out}/lecturas-texto-${t.id}-360.png`, fullPage: true });
    await page.getByRole("button", { name: "Ir a las preguntas" }).click();
    await page.getByRole("button", { name: "Ocultar pinyin" }).click();
    for (const [i, q] of t.questions.entries()) {
      const options = page.locator("main ul button");
      const box = await options.last().boundingBox();
      if (box.y + box.height > 740) bad.push(`pregunta ${i + 1}: la última opción queda en ${Math.round(box.y + box.height)}`);
      await options.nth(q.answer).click();
      await page.getByText("¡Bien!", { exact: true }).waitFor();
      const green = (await page.locator("[data-mark]").allInnerTexts()).join("");
      if (green !== q.evidence.map((e) => e.text).join("")) bad.push(`pregunta ${i + 1}: resalta «${green}»`);
      await fits(`pregunta ${i + 1}`);
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
    if (!(await page.getByText("3 de 3 preguntas bien").isVisible())) bad.push("no cuenta 3 de 3");
    if (bad.length) fails++;
    console.log(`${bad.length ? "✗" : "✓"} ${t.id}${bad.length ? `: ${bad.join("; ")}` : ""}`);
  }
}

const browser = await chromium.launch();
await Promise.all([readAll(browser).catch((e) => { fails++; console.log(`✗ todos los textos: ${e.message.slice(0, 400)}`); }), ...[[390, "light"], [390, "dark"], [360, "light"], [1366, "light"]].map(([w, s]) => run(browser, w, s).catch((e) => { fails++; console.log(`✗ ${w} ${s}: ${e.message.slice(0, 600)}`); }))]);
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
