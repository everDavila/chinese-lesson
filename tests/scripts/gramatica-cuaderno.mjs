// «Gramática» en papel de redacción (D46): responde las 24 consignas bien, mal y con «No sé», en claro y oscuro, y comprueba
// que la hoja no se mueve al corregir, que nada se corta y que lo escrito cae en las mismas casillas que lo corregido.
// Uso: node tests/scripts/gramatica-cuaderno.mjs [puerto=3096] [carpeta de capturas]   MOTOR=webkit, ANCHOS=360,390 para partirlo.
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=gramatica-todas.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !only || only.includes(w));
const prompts = JSON.parse(readFileSync("contenido/gramatica-hsk1-piloto.json", "utf8")).points.flatMap((p) => p.prompts);
const problems = new Set();
let checked = 0;

/** Mal a propósito: el error típico escrito, o la frase con la segunda palabra al final. */
function spoil(p) {
  const s = p.answers.at(-1).replace(/[。？]/, "");
  const bad = p.avoid?.[0].text;
  if (bad === "了" || bad === "吗") return s + bad;
  if (bad === "是很") return s.replace("很", "是很");
  if (bad === "都我们") return s.replace("我们都", "都我们");
  if (bad === "二个") return s.replace("两个", "二个");
  if (bad === "三书") return s.replace("三本书", "三书");
  if (bad === "有不有") return s.replace("有没有", "有不有");
  return s.length > 3 ? s[0] + s.slice(2) + s[1] : s + "吧";
}
const TRIES = { bien: (p) => p.answers.at(-1), fallo: spoil, nose: () => null, larga: (p) => `${p.answers.at(-1)}我爸爸和我妈妈都是老师。` };

const place = (page) => page.locator(".gra-es, .hoja, .hoja-line:first-child .hoja-cell:first-child").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + document.scrollingElement.scrollTop, r.width, r.height].map(Math.round).join(); }).join("|"));
const measure = (page) => page.evaluate(() => {
  const bad = [];
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  const field = document.querySelector(".hoja textarea");
  const shown = [...document.querySelectorAll(".hoja-line")].filter((e) => getComputedStyle(e).display !== "none");
  if (field) {
    const s = getComputedStyle(field);
    if (field.scrollHeight > shown.length * parseFloat(s.lineHeight) + 2) bad.push("el texto no cabe en el papel");
    field.style.height = "0";
    const lines = Math.max(1, Math.round(field.scrollHeight / parseFloat(s.lineHeight)));
    field.style.height = "";
    if (lines !== Math.max(1, Math.ceil([...field.value].length / 8))) bad.push(`se parte distinto: ${lines} renglones, ${field.value}`);
  }
  const paper = document.querySelector(".hoja > div").getBoundingClientRect();
  for (const f of document.querySelectorAll(".hoja-fix")) { const r = f.getBoundingClientRect(); if (r.left < paper.left - 12 || r.right > paper.right + 12 || r.left < 0 || r.right > innerWidth) bad.push(`corrección fuera del papel: ${f.textContent}`); }
  const last = document.querySelector(".hoja-line .hoja-cell:last-child").getBoundingClientRect();
  if (last.right > paper.right + 1) bad.push("las casillas se salen del papel");
  for (const b of document.querySelectorAll("main button, [role=status] button")) if (b.getBoundingClientRect().height < 43.5) bad.push(`botón bajo: ${b.textContent}`);
  const title = document.querySelector("[role=status] p");
  if (title && (title.getBoundingClientRect().height > 76 || title.scrollWidth > title.clientWidth + 1)) bad.push(`panel: ${title.textContent}`);
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, name) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const tag = `${name}-${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/va\.vercel-scripts\.com|\/_vercel\//.test(m.location().url)) problems.add(`${tag}: error en la consola: ${m.text().slice(0, 160)}`); });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=gramatica-todas`);
  await page.waitForFunction(() => Object.keys(document.querySelector(".hoja textarea") ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  for (const [i, p] of prompts.entries()) {
    const about = `${tag}, ${p.id}`;
    const text = TRIES[name](p);
    await page.locator(".gra-es").filter({ hasText: p.es }).waitFor();
    if (text) await page.locator(".hoja textarea").fill(text);
    if (i === 0 && name === "bien" && !(await page.evaluate(() => document.activeElement?.matches(".hoja textarea")))) problems.add(`${about}: el campo no tiene el foco`);
    for (const b of await measure(page)) problems.add(`${about}, antes: ${b}`);
    if (out && i < 8) await page.screenshot({ path: `${out}/${tag}-${i + 1}-a.png` });
    const before = await place(page);
    if (!text) await page.getByRole("button", { name: "No sé" }).click();
    else if (i % 2) await page.locator(".hoja textarea").press("Enter");
    else await page.getByRole("button", { name: "Comprobar" }).click();
    await page.getByRole("status").waitFor();
    checked++;
    const same = (await place(page)) === before;
    if (!same) problems.add(`${about}: algo se mueve`);
    for (const b of await measure(page)) problems.add(`${about}: ${b}`);
    const [title, marks] = [await page.getByRole("status").innerText(), await page.locator(".hoja-fix, .hoja-cell[data-state=wrong]").count()];
    if (name === "bien" && (!title.includes("¡Bien!") || marks)) problems.add(`${about}: una respuesta buena sale como «${title}»`);
    if (name === "fallo" && (title.includes("¡Bien!") || (!marks && !title.includes("Puede estar bien")))) problems.add(`${about}: «${text}» queda sin marcar (${title.replace(/\s+/g, " ")})`);
    if (!(await page.locator(".gra-py").count())) problems.add(`${about}: sin pinyin`);
    if (name === "fallo" && width === 1280 && !dark) console.log(`   ${text} → ${title.split("\n").filter(Boolean).slice(0, 2).join(" ")}`);
    if (out && i < 8) await page.screenshot({ path: `${out}/${tag}-${i + 1}-b.png` });
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}
const jobs = SIZES.flatMap((s) => [["bien", false], ["fallo", false], ["fallo", true], ["nose", false], ["larga", true]].map(([name, dark]) => () => run(s, dark, name)));
await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => problems.add(e.message.split("\n")[0])); }));
await browser.close();
console.log(problems.size ? [...problems].slice(0, 40).join("\n") : "Sin problemas");
console.log(`${checked} respuestas comprobadas, ${problems.size} avisos`);
process.exit(problems.size ? 1 : 0);
