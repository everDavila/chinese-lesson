// «Escuchar» con opciones que suenan parecido: recorre la tanda de ejemplo eligiendo cada respuesta posible y comprueba, en
// seis anchos, que al corregir no se mueve ninguna, que nada se corta y que la comparación y la frase caben.
// Uso: node tests/scripts/escuchar-parecidas.mjs [puerto] [carpeta de capturas]    MOTOR=webkit para el motor de Safari.
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=oir-parecidas.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const URL = `http://localhost:${port}/es/lab/xiaomo/pilot?p=oir-parecidas`;
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800]];
const problems = new Set();
let checked = 0;

const places = (page) => page.locator(".cua-opt").evaluateAll((all) => all.map((b) => [b, b.querySelector(".oir-hanzi")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.height].map(Math.round).join(); }).join(" ")).join("|"));
const measure = (page) => page.evaluate(() => {
  const bad = [];
  const box = (e) => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  const [pair, example, opts] = [".oir-pair", ".oir-example", ".oir-opts"].map((s) => box(document.querySelector(s)));
  if (pair.bottom > example.top + 1) bad.push("la comparación pisa la oración");
  if (innerWidth < 1024 && example.bottom > opts.top + 1) bad.push("la oración pisa las respuestas");
  for (const b of document.querySelectorAll(".oir-big")) if (box(b).left < box(b.parentElement).left + 4 || box(b).right > box(b.parentElement).right - 4) bad.push(`pinyin ancho: ${b.textContent}`);
  for (const n of document.querySelectorAll(".oir-note")) {
    const row = box(n.closest("button"));
    if (box(n).bottom > row.bottom || box(n).top < row.top || n.scrollWidth > n.clientWidth + 1) bad.push(`significado cortado: ${n.textContent}`);
  }
  const panel = document.querySelector("[role=status] p");
  if (box(panel).height > 76) bad.push(`frase larga: ${panel.textContent}`);
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
await Promise.all(SIZES.map(async ([width, height]) => {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => problems.add(`${width}: ${e.message}`));
  const shot = async (name) => {
    if (!out || ![360, 390, 1280].includes(width)) return;
    for (const [theme, colorScheme] of [["claro", "light"], ["oscuro", "dark"]]) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(out, `escuchar-despues-${name}-${width}-${theme}.png`), style: "nextjs-portal { display: none }" });
    }
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  };
  for (const choice of [0, 1, 2]) {
    await page.goto(URL, { waitUntil: "networkidle" });
    for (let i = 0; ; i++) {
      await page.locator(".oir-drop").waitFor();
      await page.waitForTimeout(100);
      const before = await places(page);
      if (choice === 0 && i === 0) await shot("inicial");
      await page.locator(".cua-opt").nth(choice).click();
      await page.locator(".oir-pair").waitFor();
      await page.mouse.move(0, 0);
      checked++;
      const about = `${width}, pregunta ${i + 1}, opción ${choice + 1}`;
      if (before !== await places(page)) problems.add(`${about}: se mueven las respuestas`);
      for (const b of await measure(page)) problems.add(`${about}: ${b}`);
      const wrong = await page.locator(".cua-opt[data-state=wrong] .oir-hanzi").allTextContents();
      const right = await page.locator(".cua-opt[data-state=right] .oir-hanzi").textContent();
      if ((await page.locator(".oir-heard").count()) !== 1 + wrong.length) problems.add(`${about}: comparación incompleta`);
      if (["字典", "是", "没意思"].includes(wrong[0])) await shot({ 字典: "fallo", 是: "fallo-corto", 没意思: "fallo-largo" }[wrong[0]]);
      if (!wrong.length && right === "词典") await shot("acierto");
      const go = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
      const last = (await go.textContent()) === "Terminar";
      await go.click();
      if (last) break;
    }
  }
  await context.close();
}));
await browser.close();
console.log(problems.size ? [...problems].join("\n") : `Bien: ${checked} respuestas comprobadas.`);
process.exit(problems.size ? 1 : 0);
