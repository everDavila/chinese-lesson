// Título de la corrección en «Reconoce las palabras» con dos o más fallos: solo faltan separaciones, solo sobran, o las dos cosas.
// Siempre sale la misma oración (se recarga hasta que toque), para comparar antes y después con el mismo encuadre.
// Uso: node scripts/capturas-reconoce-titulos.mjs <puerto> <antes|despues> [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [port = "3081", when = "despues", out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-28"] = process.argv.slice(2);
const { sentences } = JSON.parse(readFileSync("contenido/cortes/muestra.json", "utf8"));
const byText = new Map(sentences.map((s) => [s.cuts.replace(/[|~]/g, ""), s.cuts]));
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme, target) {
  const tag = `hsk${level}-${width}`;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => { localStorage.setItem("theme", s); }, scheme);
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/lab/reconoce-las-palabras?nivel=${level}`);
  const board = page.getByRole("group", { name: "Oración" });
  const review = page.getByRole("group", { name: "Corrección" });
  const zh = target;
  const current = async () => { await board.waitFor(); return (await board.textContent()).replace(/[。？！]$/, ""); };
  for (let n = 0; n < 200 && (await current()) !== zh; n++) await page.reload();
  check((await current()) === zh, `${tag}: no salió ${zh}`);
  const kinds = [];
  let k = -1;
  for (const c of byText.get(zh)) { if (c === "|" || c === "~") kinds[k] = c; else kinds[++k] = ""; }
  const order = [...zh].slice(0, -1).flatMap((c, i) => (c === "，" || zh[i + 1] === "，" ? [] : [i]));
  const must = order.filter((i) => kinds[i] === "|");
  const never = order.filter((i) => kinds[i] === "");
  const cases = [
    ["faltan", must.slice(0, 1), `Te faltaron ${must.length - 1} separaciones`],
    ["sobran", [...must, ...never], `Separaste ${never.length} de más`],
    ["ambas", [...must.slice(1), never[0]], "No era así"],
  ];
  for (const [name, marks, title] of cases) {
    if (name !== "faltan") await page.getByRole("button", { name: "Volver a intentar" }).click();
    for (const [at, i] of order.entries()) {
      const gap = page.locator("[data-gap]").nth(at);
      if (((await gap.getAttribute("aria-pressed")) === "true") !== marks.includes(i)) await gap.click();
    }
    await page.getByRole("button", { name: "Comprobar" }).click();
    const got = await review.getByRole("status").locator("p").first().innerText();
    console.log(tag, name, zh, "→", got);
    if (when === "despues") check(got === title, `${tag} ${name}: esperaba «${title}»`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${name}: desborda`);
    await page.screenshot({ path: `${out}/reconoce-titulo-${name}-${tag}-${when}.png`, fullPage: true });
  }
  await ctx.close();
}
await Promise.all([[1, 390, 844, "dark", "我们上午在这边见吧"], [2, 360, 740, "light", "公交车往前开了"], [3, 1366, 768, "dark", "离开家以后，我越来越想我的家人了"]].map((r) => run(...r).catch((e) => check(false, `${r.join(" ")}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
