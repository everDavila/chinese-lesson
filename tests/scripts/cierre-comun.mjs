// El cierre común (D25) donde se puede ver sin sesión: Gramática (con refuerzo), Repasar y Conocer, en el banco /lab/xiaomo/pilot.
// Comprueba los textos, el refuerzo, que nada se corte ni desborde y qué cara pone Xiaomo (D51).
// Uso: node tests/scripts/cierre-comun.mjs [puerto=3096] [carpeta de capturas]   MOTOR=webkit, ANCHOS=360,390 para partirlo.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !only || only.includes(w));
const prompts = new Map(JSON.parse(readFileSync("contenido/gramatica-hsk1-piloto.json", "utf8")).points.flatMap((p) => p.prompts).map((p) => [p.es, p]));
const problems = new Set();
let checked = 0;

const measure = () => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push(`desborda a lo ancho (${document.documentElement.scrollWidth})`);
  const sheet = document.querySelector(".fin-sheet").getBoundingClientRect();
  for (const e of document.querySelectorAll(".fin-row, .fin-row .fin-text > *:not(.sr-only), .fin-kind")) {
    const r = e.getBoundingClientRect();
    if (r.right > sheet.right + 1 || r.left < sheet.left - 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") bad.push(`se corta: ${e.className} «${e.textContent}»`);
  }
  for (const b of document.querySelectorAll(".fin-bar > *")) { const r = b.getBoundingClientRect(); if (r.height < 43.5 || r.right > innerWidth || b.scrollWidth > b.clientWidth + 1) bad.push(`botón: ${b.textContent}`); }
  if (document.querySelector(".fin-bar > *").getBoundingClientRect().height < 47.5) bad.push("el botón principal mide menos de 48 px");
  if (!document.activeElement?.matches("h1")) bad.push("el título no tiene el foco");
  return bad;
};

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, name) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(30_000);
  const tag = `${name}-${width}-${dark ? "oscuro" : "claro"}`;
  const expect = (ok, what) => { if (!ok) problems.add(`${tag}: ${what}`); };
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  const btn = (n) => page.getByRole("button", { name: n, exact: true });
  const groups = () => page.locator(".fin-sheet h2").allInnerTexts();
  const end = async (step, wants) => {
    await page.getByRole("heading", { level: 1, name: "¡Práctica completada!" }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    for (const b of await page.evaluate(measure)) problems.add(`${tag} ${step}: ${b}`);
    const [score, titles, mood] = [await page.locator(".fin-score").innerText(), (await groups()).join(" | "), await page.locator(".fin-xm").getAttribute("data-mood")];
    expect(score === wants.score, `${step}: titular «${score}»`);
    expect(titles === wants.groups, `${step}: grupos «${titles}»`);
    expect(mood === wants.mood && (await page.locator(".fin-xm img").count()) > 0, `${step}: Xiaomo pone «${mood}» y toca «${wants.mood}»`);
    expect(!(await page.getByText("Muy pronto").count()), `${step}: sigue «Muy pronto»`);
    if (out) { await page.screenshot({ path: `${out}/${tag}-${step}.png` }); if (width === 390 || width === 1280) await page.screenshot({ path: `${out}/${tag}-${step}-completa.png`, fullPage: true }); }
    checked += 1;
  };
  try {
    await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${name === "tarjeta" || name === "ficha" ? name : "gramatica"}`);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForFunction(() => [...document.querySelectorAll(document.querySelector(".gra") ? ".hoja textarea" : "main button, button")].some((e) => Object.keys(e).some((k) => k.startsWith("__reactProps"))));
    if (["bien", "mal", "perfecta", "ninguna"].includes(name)) {
      await page.waitForFunction(() => document.activeElement?.matches(".hoja textarea"));
      const round = async (n, how) => {
        for (let i = 0; i < n; i++) {
          await page.getByText(`${i + 1} / ${n}`).waitFor();
          const p = prompts.get((await page.locator(".gra-es").textContent()).replace("Escribe en chino:", "").trim());
          const kind = how[i];
          if (kind === "nose") await btn("No sé").click();
          else { await page.locator(".hoja textarea").fill(kind === "ok" ? p.answers[0] : "苹果"); await btn("Comprobar").click(); }
          await btn(i === n - 1 ? "Terminar" : "Siguiente").click();
        }
      };
      if (name === "bien") {
        await round(5, ["ok", "mal", "ok", "nose", "ok"]);
        await end("1-final", { mood: "half", score: "3 de 5 bien", groups: "Frases para reforzar · 2 | Correctas · 3" });
        const wrong = (await page.locator(".fin-wrong").allInnerTexts()).join("|");
        expect(wrong === "Escribiste 苹果|No la sabías", `lo que escribió: ${wrong}`);
        await btn("Reforzar 2 frases").click();
        expect(await page.getByText("Frases para reforzar").count() === 1, "la cabecera no dice que es refuerzo");
        await round(2, ["ok", "nose"]);
        await end("2-reforzado", { mood: "most", score: "3 de 5 bien", groups: "Frases para reforzar · 2 | Correctas · 3" });
        expect(await page.getByText("Recuperaste 1 de 2 al reforzar.").count() === 1, "no dice cuántas recuperó");
        await btn("Reforzar 1 frase").click();
        await round(1, ["ok"]);
        await end("3-todo", { mood: "recovered", score: "3 de 5 bien", groups: "Frases para reforzar · 2 | Correctas · 3" });
        expect(!(await page.getByRole("button", { name: /^Reforzar/ }).count()), "sigue ofreciendo reforzar");
      } else if (name === "perfecta") {
        await round(5, Array(5).fill("ok"));
        await end("1-final", { mood: "all", score: "5 de 5 bien", groups: "Correctas · 5" });
      } else if (name === "ninguna") {
        await round(5, ["mal", "nose", "mal", "mal", "nose"]);
        await end("1-final", { mood: "none", score: "0 de 5 bien", groups: "Frases para reforzar · 5" });
      } else {
        await round(5, ["mal", "nose", "ok", "mal", "nose"]);
        await end("1-final", { mood: "few", score: "1 de 5 bien", groups: "Frases para reforzar · 4 | Correctas · 1"});
      }
    } else if (name === "tarjeta") {
      let n = 0;
      const rates = ["No la sé", "Me costó", "Bien", "Fácil"];
      const count = { "No la sé": 0, "Me costó": 0, Bien: 0, "Fácil": 0 };
      while (!(await page.locator(".fin").count()) && n < 40) {
        const r = rates[n % 4];
        await page.getByRole("button", { name: r }).first().click();
        await btn("Siguiente").click();
        count[r] += 1; n += 1;
        await page.waitForTimeout(80);
      }
      const signs = { "No la sé": "↶", "Me costó": "~", Bien: "✓", "Fácil": "✓✓" };
      await end("1-final", { mood: "reviewed", score: `Repasaste ${n} ${n === 1 ? "palabra" : "palabras"}`, groups: rates.filter((r) => count[r]).map((r) => `${signs[r]}${r} · ${count[r]}`).join(" | ") });
    } else {
      let n = 1;
      while (!(await btn("Terminar").count()) && n < 40) { await btn("Siguiente palabra").click(); n += 1; await page.waitForTimeout(80); }
      await btn("Terminar").click();
      await end("1-final", { mood: "learned", score: `Conociste ${n} ${n === 1 ? "palabra" : "palabras"}`, groups: `Palabras nuevas · ${n}` });
      await page.locator("button.fin-row").first().click();
      expect(await page.getByRole("dialog").waitFor().then(() => true, () => false), "tocar una palabra no abre su ficha");
    }
  } catch (e) { problems.add(`${tag}: ${e.message.split("\n").slice(0, 3).join(" ")}`); if (out) await page.screenshot({ path: `${out}/FALLO-${tag}.png` }).catch(() => {}); }
  await page.close();
}
const jobs = SIZES.flatMap((s) => [["bien", false], ["mal", true], ["perfecta", false], ["ninguna", true], ["tarjeta", false], ["tarjeta", true], ["ficha", false]].map(([n, d]) => () => run(s, d, n)));
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close();
console.log(`${checked} cierres mirados. ${problems.size ? `Problemas: ${problems.size}\n${[...problems].join("\n")}` : "Sin problemas."}`);
process.exitCode = problems.size ? 1 : 0;
