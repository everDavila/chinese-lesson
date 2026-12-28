// «Lee un texto corto» (/es/lab/lee-un-texto, sin sesión): lee los tres textos, toca palabras, responde acertando y
// fallando, comprueba la ayuda contada, la línea resaltada y que nada desborde, y captura cada pantalla.
// Uso: node scripts/capturas-lee-textos.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const { texts } = JSON.parse(readFileSync("contenido/lecturas/muestra.json", "utf8"));
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme) {
  const t = texts.find((x) => x.level === level);
  const tag = `hsk${level}-${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => localStorage.setItem("theme", s), scheme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // En local no existe el script de analítica de Vercel: su 404 no cuenta.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/lee-un-texto?nivel=${level}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  const shot = (name, opts) => page.screenshot({ path: `${out}/lee-${tag}-${name}.png`, ...opts });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${where}: desborda`);
  const word = (zh) => page.locator("main button[aria-pressed]", { hasText: new RegExp(`^${zh}$`) }).first();

  await page.getByRole("heading", { name: "Lee el texto" }).waitFor();
  const body = await page.locator("main").innerText();
  check(!body.includes(t.lines[0].es), `${tag}: la traducción se ve antes de tiempo`);
  await shot("texto");
  await fits("texto");
  const orphans = await page.locator("article p").evaluateAll((ps) => ps.flatMap((p) => [...p.querySelectorAll("[data-sign]")].filter((s) => s.textContent !== "“" && s.getBoundingClientRect().left <= p.getBoundingClientRect().left + 4).map(() => p.textContent)));
  check(!orphans.length, `${tag}: un signo empieza renglón en ${orphans[0]}`);
  // Tocar: la misma palabra dos veces cuenta una; un signo no se toca.
  const [a, b] = level === 1 ? ["商店", "饺子"] : level === 2 ? ["地铁", "找不到"] : ["邻居", "奇怪"];
  await word(a).click();
  await word(a).click();
  await word(b).click();
  const line = t.lines.find((l) => l.pieces.includes(b));
  check((await page.locator("[role=status]").first().innerText()).includes(line.glosses[line.pieces.indexOf(b)]), `${tag}: no sale el significado de ${b}`);
  check((await word(b).getAttribute("aria-pressed")) === "true" && (await page.locator("main button[aria-pressed=true]").count()) === 1, `${tag}: la palabra tocada no queda marcada`);
  await page.waitForTimeout(300); // la transición del color
  await shot("palabra");
  await page.getByRole("button", { name: "Ir a las preguntas" }).click();

  for (const [i, q] of t.questions.entries()) {
    await page.getByRole("heading", { name: q.question }).waitFor();
    if (q.questionEs && i === 0) {
      await page.getByRole("button", { name: "Traducir la pregunta" }).click();
      await page.getByText(q.questionEs).waitFor();
    }
    if (i === 0) await shot("pregunta");
    // Se falla la segunda; las otras se aciertan.
    const pick = i === 1 ? (q.answer + 1) % 3 : q.answer;
    const options = page.locator("main ul button");
    const last = await options.last().boundingBox();
    // Sin desplazar nada, la última opción cabe (con la pregunta traducida ocupa más).
    if (!(q.questionEs && i === 0)) check(last.y + last.height <= height, `${tag} ${i + 1}: la última opción termina en ${Math.round(last.y + last.height)} de ${height}`);
    else console.log(`  ${tag}: traducida, termina en ${Math.round(last.y + last.height)} de ${height}`);
    await options.nth(pick).click();
    await page.getByText(i === 1 ? "No era esa" : "¡Bien!", { exact: true }).waitFor();
    const marks = page.locator("[data-answer]");
    check((await marks.count()) === q.lines.length, `${tag} ${i + 1}: líneas resaltadas`);
    const seen = await marks.first().evaluate((el) => { const box = el.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect(); return r.top >= box.top - 1 && r.top < box.bottom - 20; });
    check(seen, `${tag} ${i + 1}: la línea de la respuesta queda fuera del recuadro`);
    if (i === 1) check((await page.locator("[role=status]").last().innerText()).includes(`Era: ${q.options[q.answer]}`), `${tag}: al fallar no dice cuál era`);
    if (i < 2) await shot(i === 1 ? "fallo" : "acierto");
    await fits(`pregunta ${i + 1}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Texto terminado!" }).waitFor();
  const end = await page.locator("main").first().innerText();
  check(end.includes("2 de 3 preguntas bien"), `${tag}: cuenta de aciertos`);
  check(end.includes(level === 3 ? "Miraste 2 palabras y tradujiste 1 pregunta." : "Miraste 2 palabras."), `${tag}: ayuda contada`);
  for (const l of t.lines) check(end.includes(l.es), `${tag}: falta la traducción al final`);
  await shot("final", { fullPage: true });
  await fits("final");
  await page.getByRole("button", { name: "Leerlo otra vez" }).click();
  await page.getByRole("heading", { name: "Lee el texto" }).waitFor();
  if (level < 3) {
    for (let i = 0; i <= 3; i++) {
      if (i === 0) await page.getByRole("button", { name: "Ir a las preguntas" }).click();
      else { await page.locator("main ul button").nth(t.questions[i - 1].answer).click(); await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click(); }
    }
    check((await page.locator("main").first().innerText()).includes("Leíste sin ayuda."), `${tag}: al repetir no empieza de cero`);
    await page.getByRole("link", { name: `Leer el de HSK ${level + 1}` }).click();
    await page.getByRole("heading", { name: texts.find((x) => x.level === level + 1).title }).waitFor();
  }
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "· errores", errors.length);
  await ctx.close();
}
const RUNS = [[1, 390, 844, "light"], [2, 390, 844, "dark"], [3, 360, 740, "light"], [3, 390, 664, "dark"], [3, 1366, 768, "light"]];
await Promise.all(RUNS.map((r) => run(...r).catch((e) => check(false, `${r.join(" ")}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
