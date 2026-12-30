// «Responde» como diálogo escrito (D50), sin sesión: recorre las doce conversaciones del banco eligiendo cada respuesta posible y
// comprueba que al corregir no se mueva ninguna, que nada se corte ni desborde, que lo tocable mida 48 px, que lo que se
// oye no se vea antes, y que salgan el porqué, la respuesta en tu renglón y lo subrayado. También con pinyin (PINYIN=1).
// Uso: node --experimental-strip-types tests/scripts/responde-cuaderno.mjs [puerto=3096] [carpeta de capturas]
//      MOTOR=webkit; ANCHOS=360,390 para partirlo.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { linkMarks } from "../../src/lib/dialogue.ts";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800]].filter(([w]) => !only || only.includes(w));
const withPinyin = !!process.env.PINYIN;
const { dialogues } = JSON.parse(readFileSync(new URL("../../contenido/dialogos/muestra.json", import.meta.url), "utf8"));
const steps = dialogues.flatMap((d) => d.turns.map((t, n) => ({ d, t, n })));
const zh = (l) => l.pieces.join("");
const squash = (t) => t.replace(/\s/g, "");
const problems = new Set();
let checked = 0;

const places = (page) => page.locator(".res-opts .cua-opt").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(); }).join(" | "));
const measure = (page) => page.evaluate(() => {
  const bad = [];
  const box = (e) => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  for (const o of document.querySelectorAll(".res-opts .cua-opt")) {
    for (const e of o.querySelectorAll(".res-zh, .res-es")) {
      const range = document.createRange();
      range.selectNodeContents(e);
      const r = range.getBoundingClientRect();
      if (r.top < box(o).top || r.bottom > box(o).bottom + 1 || r.right > box(o.querySelector(".cua-mark")).left) bad.push(`respuesta cortada: ${e.textContent}`);
    }
  }
  for (const e of document.querySelectorAll(".res-q, .res-line")) if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) bad.push(`se corta: ${e.textContent}`);
  const [script, q] = [".res-script", ".res-q"].map((s) => box(document.querySelector(s)));
  if (innerWidth < 1024 ? script.bottom > q.top + 1 : [...document.querySelectorAll(".res-line")].some((l) => box(l).bottom > script.bottom + 1)) bad.push("el diálogo se sale de su sitio");
  for (const b of document.querySelectorAll("main button, header button, [role=status] button")) if (box(b).width < 47.5 || box(b).height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel}`);
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, choice) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=responde`);
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  await page.waitForFunction(() => Object.keys(document.querySelector(".cua-opt") ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.evaluate(() => document.fonts.ready);
  if (withPinyin) await page.getByRole("button", { name: "Pinyin", exact: true }).click();
  const shot = async (name) => { if (out) await page.screenshot({ path: `${out}/responde-${name}-${tag}${withPinyin ? "-pinyin" : ""}.png` }); };
  let hits = 0;
  let below = 0;
  for (const [i, { t, n }] of steps.entries()) {
    const about = `${tag}, pregunta ${i + 1}, opción ${choice + 1}`;
    await page.locator(".voz-drop").waitFor();
    const text = squash(await page.locator("main").innerText());
    if (!withPinyin && (text.includes(zh(t.ask)) || text.includes(squash(t.ask.es)))) problems.add(`${about}: se ve lo que hay que oír`);
    for (const b of await measure(page)) problems.add(`${about}, antes: ${b}`);
    below = Math.max(below, await page.evaluate(() => document.documentElement.scrollHeight - innerHeight));
    const before = await places(page);
    if (choice === 0 && [0, 9, 22].includes(i)) await shot(`${i + 1}-inicial`);
    await page.locator(".cua-opt").nth(choice).click();
    await page.locator("[role=status]").getByText(choice === t.answer ? "¡Bien!" : "No era esa").waitFor();
    checked++;
    const after = await places(page);
    if (before !== after) problems.add(`${about}: se mueven las respuestas: ${before} → ${after}`);
    for (const b of await measure(page)) problems.add(`${about}: ${b}`);
    if (squash(await page.locator(".res-q").innerText()) !== squash(t.options[choice].why)) problems.add(`${about}: falta el porqué`);
    if (!(await page.evaluate(() => document.activeElement?.matches(".res-q p")))) problems.add(`${about}: el foco no va al porqué`);
    const mine = page.locator(".res-mine");
    if (!withPinyin && !squash(await mine.innerText()).includes(zh(t.options[t.answer].line))) problems.add(`${about}: tu renglón no trae la correcta`);
    const marks = linkMarks(t);
    if ((await page.locator(".res-line [data-mark]").count()) !== marks.ask.size + marks.reply.size) problems.add(`${about}: lo subrayado no coincide`);
    if (choice === t.answer) hits++;
    if ([0, 9, 22].includes(i)) await shot(`${i + 1}-${choice === t.answer ? "acierto" : `fallo${choice}`}`);
    await page.getByRole("button", { name: n === 0 ? "Seguir" : i + 1 === steps.length ? "Terminar" : "Otra conversación", exact: true }).click();
  }
  await page.getByRole("heading", { name: `${hits} de ${steps.length} respuestas` }).waitFor();
  if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.add(`${tag}: el cierre desborda`);
  if ((await page.locator(".res-was").count()) !== steps.length - hits) problems.add(`${tag}: el cierre no dice lo que elegiste en cada fallo`);
  if (choice === 0) await shot("final");
  if (choice === 0 && below > 0) console.log(`  ${tag}: hasta ${below} px por desplazar`);
  await page.close();
}
for (const size of SIZES) await Promise.all([[false, 0], [false, 1], [true, 2], [true, 0]].map(([dark, c]) => run(size, dark, c).catch((e) => problems.add(`${size[0]}: ${e.message.slice(0, 300)}`))));
await browser.close();
console.log([...problems].slice(0, 40).join("\n") || "Sin problemas");
console.log(`${checked} respuestas comprobadas`);
process.exit(problems.size ? 1 : 0);
