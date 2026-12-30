// «Responde» (/es/lab/responde, sin sesión): recorre las cuatro conversaciones de cada nivel acertando y fallando, comprueba
// que lo que se oye no se vea antes de responder, la pista de cada nivel, la ayuda contada y que nada desborde, y captura.
// Responder, la forma y las medidas las comprueba tests/scripts/responde-cuaderno.mjs; esta mira además el audio.
// Uso: node --experimental-strip-types scripts/capturas-responde.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { hashTexto } from "../src/lib/audio-hash.ts";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-28";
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
  const said = (text, timeout = 8000) => page.waitForFunction((ts) => ts.some((t) => window.__said.includes(t)), [text, hashTexto(text)], { timeout }).then(() => true, () => false);
  const flat = async () => (await main.innerText()).replace(/\s/g, "");
  const squash = (t) => t.replace(/\s/g, "");
  const steps = list.flatMap((d) => d.turns.map((t, n) => ({ d, t, n })));

  for (const [i, { d, t, n }] of steps.entries()) {
    const at = `${tag} ${d.id} turno ${n + 1}`;
    const right = t.options[t.answer].line;
    await options.first().filter({ hasText: t.options[0].line.pieces.slice(0, 2).join("") }).waitFor();
    check(await said(zh(t.ask)), `${at}: no suena solo`);
    const before = await flat();
    check(!before.includes(zh(t.ask)) && !before.includes(squash(t.ask.es)), `${at}: se ve lo que hay que oír`);
    check(!t.options.some((o) => before.includes(squash(o.line.es))), `${at}: se ve la traducción`);
    for (const hint of [d.place, d.speaker]) if (hint && n === 0) check(before.toLowerCase().includes(squash(hint).toLowerCase()), `${at}: falta «${hint}»`);
    if (n === 1) check(before.includes(zh(d.turns[0].ask)) && before.includes(zh(d.turns[0].options[d.turns[0].answer].line)), `${at}: no se ve el primer turno`);
    const last = await options.last().boundingBox();
    if (last.y + last.height > height) console.log(`  ${at}: la última respuesta termina en ${Math.round(last.y + last.height)} de ${height}`);
    if (i < 2) await shot(i === 0 ? "pregunta" : "segundo-turno");
    // La quinta se lee y lleva pinyin antes de responder; la segunda y la cuarta se fallan.
    if (i === 4) {
      await page.getByRole("button", { name: "Ver lo que dice" }).click();
      check((await flat()).includes(zh(t.ask)), `${at}: «Ver lo que dice» no la muestra`);
      await page.getByRole("button", { name: "Pinyin", exact: true }).click();
      await page.waitForTimeout(200);
      await shot("pinyin");
      await fits("pinyin");
      await page.getByRole("button", { name: "Pinyin", exact: true }).click();
    }
    const miss = i === 1 || i === 3;
    const pick = miss ? (t.answer + 1) % 3 : t.answer;
    await options.nth(pick).click();
    await page.locator("[role=status]").getByText(miss ? "No era esa" : "¡Bien!").waitFor();
    const text = await page.locator("body").innerText();
    for (const what of [t.ask.es, right.es, t.options[pick].line.es]) check(text.includes(what), `${at}: falta «${what}»`);
    check(squash(text).includes(squash(t.options[pick].why)), `${at}: falta el porqué`);
    check((await main.locator('.cua-opt[data-state="wrong"]').count()) === (miss ? 1 : 0), `${at}: marca de lo fallado`);
    await page.waitForTimeout(250);
    if (i === 0 || i === 1) await shot(miss ? "fallo" : "acierto");
    await fits(at);
    // El panel queda fijo abajo: la respuesta correcta tiene que verse sin deslizar.
    const gap = () => page.evaluate(() => document.querySelector(".res-mine > .res-text").getBoundingClientRect().bottom - [...document.querySelectorAll("[role=status]")].at(-1).getBoundingClientRect().top);
    check((await gap()) <= 0, `${at}: el panel tapa ${Math.round(await gap())} px de la respuesta`);
    if (i === 0) {
      await page.evaluate(() => { window.__said = []; });
      await page.getByRole("button", { name: `Oír: ${zh(right)}`, exact: true }).click();
      check(await said(zh(right)), `${at}: no llega a la respuesta`);
    }
    await page.getByRole("button", { name: n === 0 ? "Seguir" : i + 1 === steps.length ? "Terminar" : "Otra conversación", exact: true }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  const end = await main.innerText();
  check(end.includes("6 de 8 respuestas") && end.includes("Entendiste 5 solo de oído."), `${tag}: resumen`);
  await shot("final", { fullPage: true });
  await fits("final");
  await page.evaluate(() => { window.__said = []; });
  await page.getByRole("button", { name: /^Oír la conversación/ }).last().click();
  // Son cuatro frases seguidas con su mp3: unos diez segundos.
  check(await said(zh(steps.at(-1).t.options[steps.at(-1).t.answer].line), 20_000), `${tag}: la última conversación no suena entera`);
  await page.getByRole("button", { name: "Hacerlas otra vez" }).click();
  await page.getByRole("button", { name: "Ver lo que dice" }).waitFor();
  await page.getByRole("button", { name: "Salir" }).click();
  await page.waitForURL(/\/es\/lab$/);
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
