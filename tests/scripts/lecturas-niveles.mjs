// Entrada por niveles de /es/lab/lee-un-texto (sin sesión): elegir nivel, abrir un texto, salir, Atrás, terminar,
// seguir con el siguiente y el avance guardado. Captura cada pantalla.
// Uso: node tests/scripts/lecturas-niveles.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3084";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const url = `http://localhost:${port}/es/lab/lee-un-texto`;
const { texts } = JSON.parse(readFileSync("contenido/lecturas/muestra.json", "utf8"));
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
  ok((await button(/^HSK 1/).textContent()).includes("0 de 1"), "sin avance al empezar");
  ok(await page.getByText("谁的手机？").isVisible() && !(await link(/谁的手机/).count()), "lo que falta escribir se ve, pero no se abre");
  await shot("lista", true);
  await button(/^HSK 2/).click();
  await page.evaluate(() => scrollTo(0, 120));
  const y = await page.evaluate(() => scrollY);
  await link(/^奶奶的红茶/).click();
  await text.waitFor();
  ok(page.url().endsWith(`?texto=${texts[1].id}`), "cada texto tiene su dirección");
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
  ok(!(await saved()).progress[texts[1].id], "«Salir» vuelve a la lista; a medias no cuenta");
  await link(/^奶奶的红茶/).click();
  await text.waitFor();
  ok(await button("Ir a las preguntas").isVisible(), "al reabrirlo empieza de cero");
  await answer(texts[1], 1);
  ok((await saved()).progress[texts[1].id].join("/") === "2/3", "al terminar guarda 2 de 3");
  ok(await page.getByRole("region", { name: "Sigue con" }).getByText("邻居的猫").isVisible(), "con el nivel leído, sigue el de HSK 3");
  await shot("final");
  await link("Leer el siguiente").click();
  await page.getByRole("heading", { name: "邻居的猫" }).waitFor();
  await text.waitFor();
  await answer(texts[2]);
  ok(!(await link("Leer el siguiente").count()), "sin nada por leer en ese nivel ni después, no propone otro");
  await page.goBack();
  await list.waitFor();
  ok((await button(/^HSK 3/).getAttribute("aria-pressed")) === "true", "Atrás después de dos textos seguidos lleva a la lista, en HSK 3");
  ok(await page.getByRole("region", { name: "Vuelve a leer" }).isVisible(), "con todo leído propone releer");
  await link(/^邻居的猫/).click();
  await text.waitFor();
  ok(!(await end.isVisible()), "reabrir un texto terminado no muestra el final de antes");
  await button("Salir").click();
  await list.waitFor();
  await page.reload({ waitUntil: "networkidle" });
  await button(/^HSK 2/).click();
  ok(await link(/奶奶的红茶.*2 de 3/s).isVisible(), "el avance sigue al recargar");
  await shot("lista-avance", true);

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

const browser = await chromium.launch();
await Promise.all([[390, "light"], [390, "dark"], [360, "light"], [1366, "light"]].map(([w, s]) => run(browser, w, s).catch((e) => { fails++; console.log(`✗ ${w} ${s}: ${e.message.slice(0, 600)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exitCode = fails ? 1 : 0;
