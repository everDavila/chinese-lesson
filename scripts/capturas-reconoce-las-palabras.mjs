// «Reconoce las palabras» (/es/lab/reconoce-las-palabras, sin sesión): recorre una tanda de ocho por nivel, con una bien,
// una mal que se reintenta, una con los opcionales puestos, una con pista y una con un solo fallo. Comprueba que separar
// no mueva nada, que ninguna palabra se parta entre renglones, el tamaño de toque, el resumen y que nada desborde.
// Uso: node scripts/capturas-reconoce-las-palabras.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-28";
const { sentences } = JSON.parse(readFileSync("contenido/cortes/muestra.json", "utf8"));
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme) {
  const tag = `hsk${level}-${width}x${height}`;
  const byText = new Map(sentences.filter((s) => s.level === level).map((s) => [s.cuts.replace(/[|~]/g, ""), s.cuts]));
  const hints = new Map(sentences.filter((s) => s.level === level).map((s) => [s.cuts.replace(/[|~]/g, ""), s.hint]));
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => localStorage.setItem("theme", s), scheme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // En local no existe el script de analítica de Vercel: su 404 no cuenta.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/reconoce-las-palabras?nivel=${level}`);
  const shot = (name, opts) => page.screenshot({ path: `${out}/reconoce-${tag}-${name}.png`, ...opts });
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
    // 0: bien. 1: uno de más y uno de menos, y se reintenta. 2: con todos los opcionales. 3: con pista. 4: un solo fallo, sin reintentar.
    const marks = new Set(n === 2 ? order.filter((i) => kinds[i]) : must);
    if (n === 1 || n === 4) marks.delete(must.at(-1));
    if (wrong) marks.add(never[0]);
    const places = () => page.locator("[data-cell]").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY)]; }));
    const start = await places();
    // Una palabra (lo que va entre cortes obligatorios o signos) está siempre en un solo renglón. Los signos no llevan celda.
    let cell = 0;
    for (const w of cuts.split(/[|，]/)) {
      const size = w.replace(/~/g, "").length;
      check(new Set(start.slice(cell, cell + size).map((p) => p[1])).size === 1, `${tag} ${zh}: ${w} se parte entre renglones`);
      cell += size;
    }
    const touch = await gaps.first().boundingBox();
    check(touch.width >= 36 && touch.height >= 44, `${tag}: zona de toque de ${touch.width}×${touch.height}`);
    if (n === 0) await shot("inicio");
    if (n === 3) { await page.getByRole("button", { name: "Pista" }).click(); await page.getByText(hints.get(zh), { exact: true }).waitFor(); await shot("pista"); }
    for (const i of marks) await gaps.nth(order.indexOf(i)).click();
    check(JSON.stringify(await places()) === JSON.stringify(start), `${tag} ${zh}: separar mueve los caracteres`);
    if (n === 0) {
      await gaps.nth(order.indexOf(must[0])).click();
      check((await gaps.nth(order.indexOf(must[0])).getAttribute("aria-pressed")) === "false", `${tag}: no se quita la separación`);
      await gaps.nth(order.indexOf(must[0])).click();
      await shot("separando");
    }
    await page.getByRole("button", { name: "Comprobar" }).click();
    const review = page.getByRole("group", { name: "Corrección" });
    await review.getByText(wrong ? /^Todavía no/ : n === 1 || n === 4 ? /^Casi/ : "¡Muy bien!").waitFor();
    check(JSON.stringify((await places()).map((p) => p[0])) === JSON.stringify(start.map((p) => p[0])), `${tag} ${zh}: corregir mueve los caracteres`);
    const text = await review.innerText();
    if (n === 1 || n === 4) check(text.includes("Falta separar") && (await review.locator("[data-wrong]").count()) >= 2, `${tag}: no explica el fallo`);
    if (wrong) check(text.includes("es una sola palabra"), `${tag}: no dice qué se partió`);
    if (n === 0 && cuts.includes("~") && !text.includes("También vale")) console.log(`  ${tag} ${cuts}: sin aviso de «también vale»`);
    if (n < 2 || n === 4) await shot(["acierto", "fallo", , , "casi"][n]);
    if (n === 1) await shot("fallo-entera", { fullPage: true });
    await fits(zh);
    if (n === 1) {
      await page.getByRole("button", { name: "Volver a intentar" }).click();
      check((await review.count()) === 0, `${tag}: al reintentar sigue la respuesta`);
      check((await page.locator("[data-gap][aria-pressed=true]").count()) === marks.size, `${tag}: al reintentar se pierde lo separado`);
      if (wrong) await gaps.nth(order.indexOf(never[0])).click();
      await gaps.nth(order.indexOf(must.at(-1))).click();
      await page.getByRole("button", { name: "Comprobar" }).click();
      await review.getByText("¡Muy bien!").waitFor();
    }
    const steps = await page.locator("[data-step]").evaluateAll((els) => els.map((e) => e.dataset.step));
    check(steps[n] === (wrong ? "wrong" : [1, 3, 4].includes(n) ? "partial" : "right"), `${tag}: tramo ${n} en ${steps[n]}`);
    await page.getByRole("button", { name: /^(Continuar|Ver resultados)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  const summary = await page.locator("main").first().innerText();
  check(summary.includes("5 de 8 al primer intento y sin pista") && summary.includes("Resolviste 2 más"), `${tag}: resumen`);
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
