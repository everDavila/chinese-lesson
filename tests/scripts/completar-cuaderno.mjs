// «Completar» como hoja de cuaderno (D35): comprueba, en varios tamaños, que al corregir no se mueve ninguna opción ni la
// frase cambia de renglones, que la palabra cae dentro de su hueco, que nada se corta y que todo lo tocable mide 48 px o más.
// Uso: node tests/scripts/completar-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari)
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=completar y ?p=completar-largas.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1036, 768], [1280, 800], [1600, 900]];
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;

const measure = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const bad = [];
  const opts = [...document.querySelectorAll(".cua-opt")];
  for (const o of opts) for (const e of o.querySelectorAll(".cua-hanzi, .cua-note")) if (!inside(box(e), box(o)) || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline") bad.push(`se corta «${e.textContent}»`);
  const ask = box(document.querySelector(".com"));
  const text = document.querySelector(".com-text");
  if (!inside(box(text), ask) || text.scrollWidth > text.clientWidth + 1) bad.push("la frase se sale de su sitio");
  const word = text.querySelector(".com-word");
  if (word && !inside(box(word), { ...box(text.querySelector(".com-gap")), top: -1e9, bottom: 1e9 })) bad.push("la palabra no cabe en el hueco");
  const zh = box(text.querySelector(".com-zh"));
  const biggest = Math.max(...[...document.querySelectorAll(".cua-hanzi")].map((e) => parseFloat(getComputedStyle(e).fontSize)));
  const panel = document.querySelector("[role=status]");
  if (panel && panel.querySelector("p").scrollHeight > 80) bad.push(`panel alto: ${panel.querySelector("p").textContent}`);
  if (panel && innerHeight >= 640 && document.querySelector(".cua-opts").getBoundingClientRect().bottom > panel.getBoundingClientRect().top + 1 && document.documentElement.scrollHeight <= innerHeight) bad.push("el panel tapa opciones");
  for (const b of document.querySelectorAll("header button, header a, main button, [role=status] button")) { const r = box(b); if (!b.closest("[inert]") && (r.width < 47.5 || r.height < 47.5)) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  return { bad, options: opts.map((o) => Object.values(box(o)).map(Math.round).join()).join(" "), zh: `${Math.round(zh.width)}x${Math.round(zh.height)}`, tall: document.documentElement.scrollHeight - innerHeight, biggest };
});

async function run(width, height, dark, p) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(60_000);
  const tag = `${p}-${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.push(`${tag}: ${e.message}`));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${p}`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // La franja de laboratorio y el pie no existen en Practicar: sin ellos, el alto es el de la pantalla real.
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  for (let q = 1; q <= 6 && await page.locator(".cua-opt").count(); q++) {
    const shot = (state) => out && page.screenshot({ path: path.join(out, `${tag}-${q}-${state}.png`) });
    if (q === 3) await page.getByRole("button", { name: "Pinyin" }).click();
    const before = await measure(page);
    await shot("a-inicial");
    await page.locator(".cua-opt").nth(q % 4 % (await page.locator(".cua-opt").count())).click();
    await page.getByRole("status").waitFor();
    const after = await measure(page);
    await shot("b-respondida");
    checked++;
    if (before.options !== after.options) problems.push(`${tag} #${q}: se mueven las opciones`);
    if (before.zh !== after.zh) problems.push(`${tag} #${q}: la frase cambia de ${before.zh} a ${after.zh}`);
    for (const m of [before, after]) for (const b of m.bad) problems.push(`${tag} #${q}: ${b}`);
    // Solo la frase de 35 caracteres puede pedir desplazarse, y solo en el teléfono.
    if (after.tall > 0 && height >= 640 && !(p === "completar-largas" && q === 5 && width < 640)) problems.push(`${tag} #${q}: la página crece ${after.tall} px`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => ["completar", "completar-largas"].flatMap((p) => [[w, h, false, p], [w, h, true, p]]));
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j); }));

// Con movimiento: la palabra correcta sale de su casilla y termina en su sitio.
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=completar`);
  await page.waitForLoadState("networkidle");
  await page.locator(".cua-opt").first().click();
  const moving = await page.locator(".com-word").evaluate(async (e) => { const a = e.getAnimations(); await Promise.all(a.map((x) => x.finished)); return { count: a.length, end: getComputedStyle(e).transform }; });
  if (moving.count !== 1 || moving.end !== "none") problems.push(`movimiento: ${JSON.stringify(moving)}`);
}
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} preguntas respondidas, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
