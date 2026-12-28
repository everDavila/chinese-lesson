// «Corta la frase» (/es/lab/corta-la-frase, sin sesión): recorre una tanda de ocho por nivel, con una bien, una con un
// corte de más y otra con uno de menos; comprueba lo que se explica, el resumen y que nada desborde, y captura.
// Uso: node scripts/capturas-corta-la-frase.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const { sentences } = JSON.parse(readFileSync("contenido/cortes/muestra.json", "utf8"));
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme) {
  const tag = `hsk${level}-${width}x${height}`;
  const byText = new Map(sentences.filter((s) => s.level === level).map((s) => [s.cuts.replace(/[|~]/g, ""), s.cuts]));
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => localStorage.setItem("theme", s), scheme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // En local no existe el script de analítica de Vercel: su 404 no cuenta.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/corta-la-frase?nivel=${level}`);
  const shot = (name, opts) => page.screenshot({ path: `${out}/corta-${tag}-${name}.png`, ...opts });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${where}: desborda`);
  const board = page.getByRole("group", { name: "Oración" });
  const seen = new Set();
  let previous = "";
  for (let n = 0; n < 8; n++) {
    await page.waitForFunction((p) => { const t = document.querySelector("[aria-label='Oración']")?.textContent; return t && t !== p; }, previous);
    previous = await board.evaluate((el) => el.textContent);
    const zh = previous.replace(/[。？！]$/, "");
    const cuts = byText.get(zh);
    check(cuts, `${tag}: oración desconocida ${zh}`);
    seen.add(zh);
    // Un botón por hueco, salvo junto a un signo: el mismo orden que en `cuts`.
    const kinds = [];
    const chars = zh.split("");
    let k = -1;
    for (const c of cuts) {
      if (c === "|" || c === "~") kinds[k] = c;
      else kinds[++k] = "";
    }
    const order = chars.slice(0, -1).flatMap((c, i) => (/，/.test(c) || /，/.test(chars[i + 1]) ? [] : [i]));
    const gaps = page.locator("[data-gap]");
    check((await gaps.count()) === order.length, `${tag} ${zh}: huecos ${await gaps.count()} de ${order.length}`);
    check(!(await page.getByRole("button", { name: "Comprobar" }).isEnabled()), `${tag}: se puede comprobar sin cortar`);
    const must = order.filter((i) => kinds[i] === "|");
    const never = order.filter((i) => kinds[i] === "");
    // La primera, bien; la segunda, con uno de más y uno de menos; la tercera, con todos los opcionales puestos.
    const wrong = n === 1 && never.length > 0;
    const marks = new Set(n === 2 ? order.filter((i) => kinds[i]) : must);
    if (n === 1) marks.delete(must.at(-1));
    if (wrong) marks.add(never[0]);
    for (const i of marks) await gaps.nth(order.indexOf(i)).click();
    if (n === 0) {
      // Tocar otra vez quita el corte.
      await gaps.nth(order.indexOf(must[0])).click();
      check((await gaps.nth(order.indexOf(must[0])).getAttribute("aria-pressed")) === "false", `${tag}: no se quita el corte`);
      await gaps.nth(order.indexOf(must[0])).click();
      await shot("cortando");
      const box = await board.boundingBox();
      check(box.x >= 0 && box.x + box.width <= width, `${tag}: el tablero se sale`);
    }
    await page.getByRole("button", { name: "Comprobar" }).click();
    await page.getByText(n === 1 ? "Casi: mira los cortes" : "¡Bien cortada!", { exact: true }).waitFor();
    const text = await page.locator("[role=status]").last().innerText();
    if (n === 1) check(text.includes("Faltó cortar entre") && (!wrong || text.includes("es una sola palabra")), `${tag}: no explica el fallo`);
    check((await page.locator("[data-state=missed]").count()) === (n === 1 ? 1 : 0), `${tag} ${zh}: cortes que faltan`);
    // La traducción se lee sin desplazar: el panel no la tapa.
    const [es, panel] = [await page.locator("main [lang='zh-Latn'] + p").boundingBox(), await page.locator("[role=status]").last().boundingBox()];
    if (es.y + es.height > panel.y) console.log(`  ${tag} ${zh}: el panel tapa ${Math.round(es.y + es.height - panel.y)} px de la traducción`);
    if (n < 2) await shot(n === 1 ? "fallo" : "acierto");
    await fits(zh);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check((await page.locator("main").first().innerText()).includes("7 de 8 oraciones bien cortadas"), `${tag}: resumen`);
  await shot("final", { fullPage: true });
  await fits("final");
  await page.getByRole("button", { name: "Otras ocho oraciones" }).click();
  await board.waitFor();
  check(!seen.has((await board.evaluate((el) => el.textContent)).replace(/[。？！]$/, "")), `${tag}: la segunda tanda repite`);
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "· errores", errors.length);
  await ctx.close();
}
const RUNS = [[1, 390, 844, "light"], [2, 390, 844, "dark"], [3, 360, 740, "light"], [3, 390, 664, "dark"], [3, 1366, 768, "light"]];
await Promise.all(RUNS.map((r) => run(...r).catch((e) => check(false, `${r.join(" ")}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
