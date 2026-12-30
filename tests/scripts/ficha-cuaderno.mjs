// La ficha de una palabra como hoja de cuaderno (D48), sin sesión: a pantalla completa (/lab/xiaomo/pilot?p=ficha) y sobre el
// resultado (?p=escribir, con palabras de 1 a 4 caracteres). Con todo abierto, que nada se corte ni desborde, que lo tocable
// mida 48 px, que abrir un apartado no mueva lo de arriba y que el papel sea recto.
// Uso: node tests/scripts/ficha-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit; ANCHOS=360,390)
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1280, 800]].filter(([w]) => !only || only.includes(w));
const LONG = "水,朋友,笔记本,不好意思";
const problems = [];
let measured = 0;
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();

const measure = (page) => page.evaluate(() => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  const fic = document.querySelector(".fic");
  // Las piezas de «Cómo se forma» sobresalen 4 px a propósito: es el fondo de su ayuda.
  for (const e of fic.querySelectorAll("section, div, p, li, summary, .fic-pinyin")) if (e.scrollWidth > e.clientWidth + 1 && !e.matches(".fic-body p.flex") && getComputedStyle(e).display !== "inline") bad.push(`se corta ${e.className || e.tagName}: ${e.textContent.slice(0, 25)}`);
  for (const e of fic.querySelectorAll(":scope > :not(details:last-child) :is(button, summary)")) { const r = e.getBoundingClientRect(); if (r.width < 47.5 || r.height < 47.5) bad.push(`menos de 48 px: ${e.textContent || e.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  for (const e of [fic, ...fic.querySelectorAll("details, .fic-word, .fic-line, .cua-cell")]) if (getComputedStyle(e).borderRadius !== "0px") bad.push(`con esquinas redondas: ${e.className || e.tagName}`);
  const cells = [...fic.querySelectorAll(".fic-word .cua-cell")].map((c) => c.getBoundingClientRect());
  if (cells.some((c) => c.width < 56 || Math.abs(c.width - c.height) > 1)) bad.push(`casillas de ${cells.map((c) => `${Math.round(c.width)}x${Math.round(c.height)}`)}`);
  return bad;
});
/** Mide cerrada, y con las frases y los apartados abiertos. */
async function check(page, tag) {
  const note = (list) => problems.push(...list.map((t) => `${tag}: ${t}`));
  note(await measure(page));
  const more = page.locator(".fic-toggle");
  if (await more.count()) {
    const top = () => more.evaluate((e) => Math.round(e.getBoundingClientRect().top - document.querySelector(".fic").getBoundingClientRect().top));
    const y = await top();
    await more.click();
    if ((await top()) !== y) note(["el botón de las frases se mueve al abrirlas"]);
  }
  await page.evaluate(() => document.querySelectorAll(".fic details:not(:last-child)").forEach((d) => (d.open = true)));
  note(await measure(page));
  measured += 2;
}

async function run([width, height], dark) {
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  const open = async (query) => {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
    page.setDefaultTimeout(30_000);
    page.on("pageerror", (e) => problems.push(`${tag}: ${e.message}`));
    await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?${query}`);
    await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
    return page;
  };
  const shot = async (page, name) => { if (out) { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/${name}-${tag}.png` }); } };

  const study = async () => {
    const page = await open("p=ficha");
    const next = page.getByRole("button", { name: "Siguiente palabra" });
    await page.locator(".fic").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => Object.keys(document.querySelector(".fic-toggle") ?? {}).some((k) => k.startsWith("__react")));
    await shot(page, "conocer");
    for (let i = 1; ; i++) {
      await check(page, `${tag} conocer ${i}`);
      if (i === 1) await shot(page, "conocer-abierta");
      if (!(await next.count())) break;
      await next.click();
      await page.getByText(`${i + 1} / 10`, { exact: true }).waitFor();
    }
    await page.close();
  };
  const sheet = async () => {
    const page = await open(`p=escribir&palabras=${encodeURIComponent(LONG)}`);
    const help = page.getByRole("button", { name: "No me sale", exact: true });
    for (let i = 0; i < LONG.split(",").length; i++) {
      await page.locator(".esc-box [role=application] svg").first().waitFor();
      if (i === 0) {
        await shot(page, "escribir");
        const styles = await help.evaluate((e) => [getComputedStyle(e).borderTopColor, getComputedStyle(e).backgroundColor, getComputedStyle(document.body).backgroundColor]);
        if (!/transparent|, 0\)$|\/ 0\)$/.test(styles[0]) || styles[1] === styles[2]) problems.push(`${tag}: las ayudas de Escribir deben ir sin borde y con fondo: ${styles}`);
      }
      await help.click();
      await page.getByRole("button", { name: "Seguir", exact: true }).click();
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
    await page.locator("button.fin-row").first().click();
    for (let i = 1, total = LONG.split(",").length; i <= total; i++) {
      await page.locator("[role=dialog] .fic").waitFor();
      await page.getByRole("dialog").getByText(`${i} de ${total}`).waitFor();
      const word = (await page.locator(".fic-word .cua-row").innerText()).replace(/\s/g, "");
      if (word.length === 1 || word.length === 4) await shot(page, `resultado-${word.length}`);
      await check(page, `${tag} resultado ${word}`);
      if (i < total) await page.getByRole("dialog").getByRole("button", { name: "Siguiente" }).click();
    }
    await page.close();
  };
  await Promise.all([study(), sheet()].map((p) => p.catch((e) => problems.push(`${tag}: ${e.message.split("\n").slice(0, 3).join(" ")}`))));
}
for (const size of SIZES) await Promise.all([run(size, false), run(size, true)]);
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas", `\n${measured} fichas medidas`);
process.exit(problems.length ? 1 : 0);
