// «Elegir» como hoja de cuaderno: comprueba, en varios tamaños, que al corregir no se mueve ninguna respuesta,
// que nada se corta ni se desborda y que todo lo tocable mide 48 px o más. Con carpeta, guarda además las capturas.
// Uso: node tests/scripts/elegir-cuaderno.mjs [puerto] [carpeta de capturas]
//   MOTOR=webkit para probar con el motor de Safari (npx playwright install webkit, una vez).
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=elegir y ?p=elegir-largas.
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
  const rects = [...document.querySelectorAll(".cua-opt")].map((b) => { const r = b.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(","); });
  const cut = [];
  for (const b of document.querySelectorAll(".cua-opt")) {
    const box = b.getBoundingClientRect();
    for (const el of b.querySelectorAll(".cua-main, .cua-rest, .cua-owner, .cua-hanzi, .cua-note")) {
      const r = el.getBoundingClientRect();
      if (r.top < box.top - 1 || r.bottom > box.bottom + 1 || r.right > box.right + 1 || r.left < box.left - 1 || el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== "inline") cut.push(`${el.className}: ${el.textContent}`);
      if (el.matches(".cua-main") && el.scrollHeight > el.clientHeight + 3) cut.push(`recortado ${el.textContent}`);
    }
  }
  // La pregunta se ve: la palabra (o el significado) es más grande que cualquier respuesta, y cabe.
  const big = document.querySelector(".cua-stage .cua-cell:not(.cua-cell-empty)");
  if (big) {
    const words = [...document.querySelectorAll(".cua-stage .cua-cell:not(.cua-cell-empty)")].map((c) => c.getBoundingClientRect());
    if (words[0].width < 56) cut.push(`la palabra de la pregunta mide ${Math.round(words[0].width)} px`);
    if (words[0].left < 0 || words.at(-1).right > document.querySelector(".cua-ask").getBoundingClientRect().right + 1) cut.push("la palabra de la pregunta se sale");
  }
  if (!document.querySelector(".cua-line") && !big && !document.querySelector(".cua-mean")) cut.push("no hay pregunta");
  const ask = document.querySelector(".cua-fill") ?? document.querySelector(".cua-ask");
  if (ask.scrollHeight > ask.clientHeight + 2 || (ask.scrollWidth > ask.clientWidth + 2)) cut.push(`pregunta ${ask.scrollWidth}x${ask.scrollHeight} en ${ask.clientWidth}x${ask.clientHeight}`);
  const panel = document.querySelector("[role=status]");
  const text = panel?.querySelector("p");
  if (text && text.scrollHeight > 80) cut.push(`panel ${text.textContent}`);
  const small = [...document.querySelectorAll("header button, header a, main button, [role=status] button")].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 47.5 || r.height < 47.5; }).map((b) => `${b.textContent || b.ariaLabel} ${Math.round(b.getBoundingClientRect().width)}x${Math.round(b.getBoundingClientRect().height)}`);
  const doc = document.documentElement;
  return { rects, cut, small, wide: doc.scrollWidth - doc.clientWidth, tall: doc.scrollHeight - doc.clientHeight };
});

async function run(width, height, dark, p) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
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
    if (before.rects.join() !== after.rects.join()) problems.push(`${tag} #${q}: se mueven ${before.rects[0]} → ${after.rects[0]}`);
    for (const [when, m] of [["antes", before], ["después", after]]) {
      for (const c of m.cut) problems.push(`${tag} #${q} ${when}: ${c}`);
      if (m.small.length) problems.push(`${tag} #${q} ${when}: menos de 48 px: ${m.small.join(" | ")}`);
      if (m.wide > 0 || (m.tall > 0 && height >= 640)) problems.push(`${tag} #${q} ${when}: la página se desborda ${m.wide}x${m.tall}`);
    }
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => ["elegir", "elegir-largas"].flatMap((p) => [[w, h, false, p], [w, h, true, p]]));
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j); }));
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} preguntas respondidas, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
