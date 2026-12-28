// «Responde» (/es/lab/responde, sin sesión): recorre los cuatro diálogos de cada nivel acertando y fallando, comprueba
// que lo que se oye no se vea antes de responder, los porqués, la ayuda contada y que nada desborde, y captura.
// Uso: node --experimental-strip-types scripts/capturas-responde.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { hashTexto } from "../src/lib/audio-hash.ts";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const { dialogues } = JSON.parse(readFileSync("contenido/dialogos/muestra.json", "utf8"));
const zh = (l) => l.pieces.join("");
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme) {
  const list = dialogues.filter((d) => d.level === level);
  const tag = `hsk${level}-${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => {
    localStorage.setItem("theme", s);
    // Anota lo que se manda a decir, y lo da por dicho: el navegador de prueba no tiene voz china.
    window.__said = [];
    window.speechSynthesis.speak = (u) => { window.__said.push(u.text); setTimeout(() => u.onend?.(), 150); };
    // Las frases que ya existían en Renshi suenan con su mp3: se anota su código.
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__said.push(this.src.match(/(\w+)\.mp3/)?.[1]); return play.call(this); };
  }, scheme);
  const page = await ctx.newPage();
  const errors = [];
  const mp3 = [];
  page.on("response", (res) => res.url().endsWith(".mp3") && mp3.push(res.status()));
  page.on("pageerror", (e) => errors.push(e.message));
  // En local no existe el script de analítica de Vercel: su 404 no cuenta.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/responde?nivel=${level}`);
  const shot = (name, opts) => page.screenshot({ path: `${out}/responde-${tag}-${name}.png`, ...opts });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${where}: desborda`);
  const main = page.locator("main").first();
  const options = main.locator("ul button");
  const said = (text) => page.waitForFunction((ts) => ts.some((t) => window.__said.includes(t)), [text, hashTexto(text)], { timeout: 8000 }).then(() => true, () => false);
  const flat = async () => (await main.innerText()).replace(/\s/g, "");

  for (const [i, d] of list.entries()) {
    const at = `${tag} ${d.id}`;
    await options.first().filter({ hasText: d.options[0].line.pieces[0] }).waitFor();
    check(await said(zh(d.ask)), `${at}: no suena solo`);
    const before = await flat();
    check(!before.includes(zh(d.ask)) && !before.includes(d.ask.es.replace(/\s/g, "")), `${at}: se ve lo que hay que oír`);
    check(!d.options.some((o) => before.includes(o.line.es.replace(/\s/g, ""))), `${at}: se ve la traducción`);
    const last = await options.last().boundingBox();
    check(last.y + last.height <= height, `${at}: la última respuesta termina en ${Math.round(last.y + last.height)} de ${height}`);
    if (i === 0) await shot("pregunta");
    // La tercera se lee antes de responder y lleva pinyin; la segunda se falla.
    if (i === 2) {
      await page.getByRole("button", { name: "Leer lo que dice" }).click();
      check((await flat()).includes(zh(d.ask)), `${at}: «Leer lo que dice» no la muestra`);
      await page.getByRole("button", { name: "Mostrar pinyin" }).click();
      await page.waitForTimeout(200);
      await shot("pinyin");
      await fits("pinyin");
      await page.getByRole("button", { name: "Ocultar pinyin" }).click();
    }
    await options.nth(i === 1 ? (d.answer + 1) % 3 : d.answer).click();
    await page.getByText(i === 1 ? "No era esa" : "¡Bien!", { exact: true }).waitFor();
    const text = await page.locator("body").innerText();
    for (const [k, o] of d.options.entries()) {
      check(text.includes(o.line.es), `${at}: falta la traducción ${k + 1}`);
      check(text.replace(/\s/g, "").includes(o.why.replace(/\s/g, "")), `${at}: falta el porqué ${k + 1}`);
    }
    check(text.includes(d.ask.es) && (i !== 1 || text.includes(`Era: ${zh(d.options[d.answer].line)}`)), `${at}: falta lo que se dijo o cuál era`);
    await page.waitForTimeout(250);
    if (i < 2) await shot(i === 1 ? "fallo" : "acierto");
    await fits(d.id);
    // El panel queda fijo abajo: bajando del todo, la última respuesta no puede quedar tapada.
    if (i === 1) {
      const covered = await options.last().evaluate((el) => el.getBoundingClientRect().bottom - [...document.querySelectorAll("[role=status]")].at(-1).getBoundingClientRect().top);
      if (covered > 0) console.log(`  ${at}: al corregir, el panel tapa ${Math.round(covered)} px de la última respuesta`);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      const [o, p] = [await options.last().boundingBox(), await page.locator("[role=status]").last().boundingBox()];
      check(o.y + o.height <= p.y, `${at}: aun bajando, el panel tapa la última respuesta`);
    }
    if (i === 0) {
      await page.evaluate(() => { window.__said = []; });
      await page.getByRole("button", { name: "Escuchar el diálogo" }).click();
      check(await said(zh(d.options[d.answer].line)), `${at}: el diálogo no llega a la respuesta`);
    }
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  const end = await main.innerText();
  check(end.includes("3 de 4 respuestas bien") && end.includes("Entendiste 2 solo de oído. Usaste el pinyin."), `${tag}: resumen`);
  await shot("final", { fullPage: true });
  await fits("final");
  await page.getByRole("button", { name: "Hacerlos otra vez" }).click();
  await page.getByRole("button", { name: "Leer lo que dice" }).waitFor();
  check(!mp3.some((s) => s >= 400), `${tag}: un audio no existe`);
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "· mp3", mp3.length, "· errores", errors.length);
  await ctx.close();
}
const RUNS = [[1, 390, 844, "light"], [2, 390, 844, "dark"], [3, 360, 740, "light"], [3, 390, 664, "dark"], [2, 1366, 768, "light"]];
await Promise.all(RUNS.map((r) => run(...r).catch((e) => check(false, `${r.join(" ")}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
