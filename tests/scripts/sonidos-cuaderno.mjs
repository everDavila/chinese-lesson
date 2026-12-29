// «¿Cómo se lee?» como tarjeta que se completa: responde cada opción de cada pregunta, en claro y oscuro, y comprueba que al
// corregir no se mueve nada, que nada se corta ni se pisa y que las opciones no delatan la respuesta.
// Uso: node tests/scripts/sonidos-cuaderno.mjs [puerto=3096] [carpeta de capturas]   MOTOR=webkit, ANCHOS=360,390 para partirlo.
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=sonidos y ?p=sonidos-largas.
import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !only || only.includes(w));
const problems = new Set();
let checked = 0;

const places = (page) => page.locator(".lee-card, .lee .cua-q h1, .cua-opt").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(); }).join("|"));
const measure = (page) => page.evaluate(() => {
  const bad = [];
  const box = (e) => e.getBoundingClientRect();
  const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  const edge = box(document.querySelector(".lee-edge"));
  const face = document.querySelector(".lee-face:not([inert])");
  for (const e of face.querySelectorAll(".cua-cell, .lee-py, .lee-gap, .lee-pin, .lee-es, .lee-ex p, .cua-say")) {
    const r = box(e);
    if (r.left < edge.left || r.right > edge.right || r.top < edge.top || r.bottom > edge.bottom) bad.push(`sale del marco: ${e.className} ${e.textContent}`);
  }
  const say = face.querySelector(".cua-say");
  if (say && hit(text(face.querySelector(".lee-pin")), box(say))) bad.push(`el pinyin pisa el audio: ${face.querySelector(".lee-pin").textContent}`);
  for (const b of document.querySelectorAll(".cua-opt")) {
    const mark = b.querySelector(".cua-mark");
    for (const e of b.querySelectorAll(".lee-o, .cua-hanzi, .cua-note")) {
      const r = text(e);
      const o = box(b);
      if (r.left < o.left || r.right > o.right || r.top < o.top - 1 || r.bottom > o.bottom + 1 || (e.matches(".cua-note") && e.scrollHeight > e.clientHeight + 3)) bad.push(`opción cortada: ${b.innerText}`);
      if (getComputedStyle(mark).visibility !== "hidden" && !e.matches(".cua-note") && hit(r, box(mark))) bad.push(`la opción pisa la marca: ${e.textContent}`);
    }
  }
  const panel = document.querySelector("[role=status] p");
  if (panel && box(panel).height > 76) bad.push(`panel largo: ${panel.textContent}`);
  for (const b of document.querySelectorAll("main button:not([inert] *), [role=status] button")) if (box(b).width < 47.5 || box(b).height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel}`);
  return bad;
});
const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s/g, "").toLowerCase();

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, p, choice) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const tag = `${p}-${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/va\.vercel-scripts\.com|\/_vercel\//.test(m.location().url)) problems.add(`${tag}: error en la consola: ${m.text().slice(0, 160)}`); });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${p}`);
  // La respuesta se toca cuando React ya tomó los botones: antes, ese primer toque se pierde.
  await page.waitForFunction(() => Object.keys(document.querySelector(".cua-opt") ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  for (let i = 0, last = false; !last; i++) {
    const about = `${tag}, pregunta ${i + 1}, opción ${choice + 1}`;
    await page.locator(".lee-before:not([inert])").waitFor();
    for (const b of await measure(page)) problems.add(`${about}, antes: ${b}`);
    const readings = await page.locator(".lee-o").allTextContents();
    if (readings.length) {
      const sizes = Object.values(Object.groupBy(readings, plain)).map((g) => g.length).sort().join();
      if (sizes === "1,1,2") problems.add(`${tag}, pregunta ${i + 1}: una sola pareja delata la respuesta: ${readings}`);
    }
    if (await page.getByRole("region", { name: "En contexto" }).count()) problems.add(`${about}: la oración sale antes de responder`);
    const before = await places(page);
    if (out && choice === 0) await page.screenshot({ path: `${out}/${tag}-${i + 1}-a.png` });
    await page.locator(".cua-opt").nth(choice).click();
    await page.getByRole("status").waitFor();
    await page.mouse.move(0, 0);
    checked++;
    if (before !== await places(page)) problems.add(`${about}: algo se mueve`);
    for (const b of await measure(page)) problems.add(`${about}: ${b}`);
    if (await page.locator(".cua-opt[data-state=right]").count() !== 1) problems.add(`${about}: no se marca la correcta`);
    if (out) await page.screenshot({ path: `${out}/${tag}-${i + 1}-b${choice + 1}.png` });
    const go = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
    last = (await go.textContent()) === "Terminar";
    await go.click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}
const jobs = SIZES.flatMap((s) => [["sonidos", false], ["sonidos-largas", false], ["sonidos-largas", true]].flatMap(([p, dark]) => [0, 1, 2, 3].map((c) => () => run(s, dark, p, c))));
await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => problems.add(e.message.split("\n")[0])); }));
await browser.close();
console.log(problems.size ? [...problems].slice(0, 40).join("\n") : "Sin problemas");
console.log(`${checked} respuestas comprobadas, ${problems.size} avisos`);
process.exit(problems.size ? 1 : 0);
