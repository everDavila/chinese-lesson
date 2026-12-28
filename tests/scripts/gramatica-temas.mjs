// Recorrido y capturas de la entrada por temas de /lab/gramatica-niveles: lista, ficha del tema,
// práctica, final, avance guardado y «Todo mezclado». 390 px claro y oscuro; 360 y 1366 en claro.
// Uso: node tests/scripts/gramatica-temas.mjs [puerto]
// Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/. No toca la base.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [port = "3083"] = process.argv.slice(2);
const url = `http://localhost:${port}/es/lab/gramatica-niveles`;
const KEY = "renshi:lab-gramatica";
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const dir = path.join(path.dirname(common), "bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
let fails = 0;

async function run(browser, width, scheme) {
  const tag = `${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ok = (cond, msg) => {
    console.log(`${cond ? "✓" : "✗"} ${tag}: ${msg}`);
    if (!cond) fails++;
  };
  const ctx = await browser.newContext({ viewport: { width, height: width > 1000 ? 768 : 844 }, colorScheme: scheme });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && /hydrat/i.test(m.text()) && errors.push(m.text()));
  const shot = async (name, fullPage = false) => {
    if (fullPage) await page.evaluate(() => scrollTo(0, 0)); // la franja fija saldría a media captura
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(dir, `gramatica-temas-${name}-${tag}.png`), fullPage });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: nada se sale a lo ancho`);
  };
  const button = (name) => page.getByRole("button", { name });
  const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
  const rule = page.locator("main span.bg-accent.rounded-full");
  /** Responde lo que haya (bien o mal, da igual) y pasa a la siguiente. */
  const answer = async (onAnswered) => {
    const bank = page.locator('[aria-label="Palabras"] button');
    const kind = (await page.locator("main p").filter({ hasText: /Gramática · HSK \d ·/ }).first().textContent()).split("·").pop().trim();
    if (kind === "Ordena" || kind === "Transforma") {
      while (await bank.count()) await bank.first().click();
      await button("Comprobar").click();
    } else if (kind === "Encuentra el error") await page.locator('[aria-label="Frase con un error"] button').first().click();
    else await page.locator("main ul li button").first().click();
    await onAnswered?.();
    await button(/^(Siguiente|Terminar)$/).click();
  };

  await page.goto(url, { waitUntil: "networkidle" });
  ok(await page.getByText("0 de 12").isVisible(), "sin avance al empezar");
  await button(/^HSK 2/).click();
  ok(await page.getByRole("heading", { name: "Verbo + 过: lo que ya viviste" }).isVisible(), "«Sigue con» es el primer tema de HSK 2");
  ok((await button(/^Qué pasó y cómo terminó/).getAttribute("aria-expanded")) === "true", "abre la familia del que sigue");
  await shot("lista", true);
  await button(/^Describir y comparar/).click();
  await button("比: comparar").click();
  ok(await page.getByRole("heading", { level: 1, name: "比: comparar" }).evaluate((e) => e === document.activeElement), "el foco pasa al título del tema");
  await shot("tema");
  await shot("tema-completo", true);
  await button(/^Sigue en HSK 3/).click();
  ok(await page.getByRole("heading", { level: 1, name: "比 + cuánto más" }).isVisible(), "la continuación lleva a HSK 3");
  const topicTitle = (name) => page.getByRole("heading", { level: 1, name, exact: true });
  const list = page.getByRole("heading", { level: 1, name: "Gramática", exact: true });
  await page.goBack();
  await topicTitle("比: comparar").waitFor();
  await page.goBack();
  await list.waitFor();
  ok((await button(/^HSK 2/).getAttribute("aria-pressed")) === "true", "Atrás: de la continuación al tema y del tema a la lista de HSK 2");
  if (width < 1000) ok((await page.evaluate(() => scrollY)) > 0, "Atrás vuelve a la altura de la lista donde estabas");
  await page.goForward();
  await topicTitle("比: comparar").waitFor();
  await button("Todos los temas").click();
  await list.waitFor();
  ok((await page.evaluate(() => location.hash)) === "", "«Todos los temas» vuelve por el mismo historial");
  await button("比: comparar").click();
  const total = Number((await button(/^Practicar \d+ ejercicios$/).textContent()).match(/\d+/)[0]);
  await button(/^Practicar/).click();
  await shot("practica");
  await answer();
  await button("Salir").click();
  ok(await page.getByRole("heading", { level: 1, name: "比: comparar" }).isVisible(), "Salir vuelve al tema");
  ok(!(await saved()).progress["2:bi"], "una práctica a medias no cuenta");
  await button(/^Practicar/).click();
  await answer();
  await page.goBack();
  await topicTitle("比: comparar").waitFor();
  ok(true, "Atrás a media práctica vuelve al tema");
  await page.goForward();
  await page.waitForTimeout(300);
  ok((await topicTitle("比: comparar").isVisible()) && !(await page.evaluate(() => location.hash)).includes("practica"), "Adelante no revive la práctica: queda en el tema");
  await button(/^Practicar/).click();
  for (let i = 0; i < total; i++) await answer();
  const [right, n] = (await saved()).progress["2:bi"];
  ok(n === total && (await page.getByText(`${right} de ${total} a la primera`).isVisible()), `al terminar guarda ${right}/${n}`);
  await shot("final");
  if (right < n) {
    await button(/^Repasar \d+ frases?$/).click();
    for (let i = 0; i < n - right; i++) await answer();
    ok((await saved()).progress["2:bi"][0] === right, "repasar lo fallado no cambia el resultado");
  }
  await button("Todos los temas").click();
  await list.waitFor();
  await page.reload({ waitUntil: "networkidle" });
  ok(await page.getByText("1 de 24").first().isVisible(), "el avance y el nivel siguen al recargar");
  await button(/^Describir y comparar/).click();
  await shot("lista-avance", true);

  await button(/^Todo mezclado/).click();
  let hidden = true;
  let shown = true;
  for (let i = 0; i < 4; i++) {
    hidden &&= (await rule.count()) === 0;
    if (i === 0) await shot("mezcla");
    await answer(async () => {
      await page.waitForTimeout(100);
      shown &&= (await rule.count()) === 1;
      if (i === 0) await shot("mezcla-respondida");
    });
  }
  ok(hidden, "mezclado: el tema no se ve antes de responder");
  ok(shown, "mezclado: el tema sale al responder");
  await page.goBack();
  await list.waitFor();
  ok(true, "Atrás desde «Todo mezclado» vuelve a la lista");

  // Enlace directo a un tema, en una pestaña nueva: Atrás lleva a la lista, no fuera.
  const direct = await ctx.newPage();
  await direct.goto(`${url}#1-dou`, { waitUntil: "networkidle" });
  ok(await direct.getByRole("heading", { level: 1, name: "都: todos, los dos" }).isVisible(), "un enlace abre su tema");
  if (width === 390) await direct.screenshot({ path: path.join(dir, `gramatica-temas-regla-hsk1-${tag}.png`) });
  await direct.goBack();
  await direct.getByRole("heading", { level: 1, name: "Gramática", exact: true }).waitFor();
  ok(true, "y Atrás desde el enlace lleva a la lista");
  ok(errors.length === 0, `sin errores de página${errors.length ? `: ${errors[0].slice(0, 300)}` : ""}`);
  await ctx.close();
}

const browser = await chromium.launch();
await Promise.all([[390, "light"], [390, "dark"], [360, "light"], [1366, "light"]].map(([w, s]) => run(browser, w, s).catch((e) => { fails++; console.log(`✗ ${w} ${s}: ${e.message.slice(0, 600)}`); })));
await browser.close();
console.log(fails ? `Fallan ${fails}.` : "Todo bien.");
process.exit(fails ? 1 : 0);
