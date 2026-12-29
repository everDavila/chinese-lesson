// «Ordenar» como hoja de cuaderno (D36): comprueba, en varios tamaños, que ni al escribir ni al corregir se mueve nada, que
// solo se señala lo que hay que mover, que nada se corta y que todo lo tocable mide 48 px o más.
// Uso: node tests/scripts/ordenar-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari)
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=ordenar y ?p=ordenar-largas.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1036, 768], [1280, 800], [1600, 900]];
// Cada frase con el orden que se pone y las piezas que deben salir en rojo («» = acierta).
const CASES = {
  ordenar: [["我 喜欢 茶 喝", "茶|喝"], ["我 想 喝 水", ""], ["给 我 一 杯 水 请", "请"], ["这 是 书 我 的", "书|我 的"], ["他 是 我 的 朋友", ""]],
  "ordenar-largas": [["他们 打 篮球 在 球场", "在 球场"], ["什么 你 学", "什么"], ["她 不 喜欢 颜色 这 条 裙子 的", "颜色|这 条 裙子 的"], ["我 今天 有 三 节 课", ""], ["他 雨 很 大 但是 还是 出门 了", "他"], ["我们 在 找 一个 漂亮 的 住 屋子", "住|屋子"]],
};
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;

const measure = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; };
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const at = (e) => Object.values(box(e)).map(Math.round).join();
  const bad = [];
  const [ask, low] = [".ord-ask", ".ord-low"].map((s) => document.querySelector(s));
  for (const e of ask.querySelectorAll(".ord-es, .ord-line, .ord-word, .ord-tail")) if (!e.closest("[inert]") && !inside(box(e), { ...box(ask), right: box(ask).right })) bad.push(`se sale de arriba «${e.textContent}»`);
  for (const e of low.querySelectorAll(".ord-right > span, .ord-why, .cua-say")) if (!inside(box(e), box(low))) bad.push(`se sale de abajo «${e.textContent || e.ariaLabel}»`);
  for (const b of low.querySelectorAll(".ord-tile")) for (const e of b.children) if (!inside(box(e), box(b))) bad.push(`no cabe «${e.textContent}»`);
  for (const b of document.querySelectorAll("header button, header a, main button, .sticky button")) { const r = box(b); if (!b.closest("[inert]") && (r.width < 47.5 || r.height < 47.5)) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  const bar = document.querySelector(".sticky.bottom-0");
  if (box(bar).top < box(low).bottom - 1) bad.push(`el panel tapa ${Math.round(box(low).bottom - box(bar).top)} px`);
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  return { bad, fixed: [ask, low, ask.querySelector(".ord-es"), ask.querySelector(".ord-lines"), bar].map(at).join(" "), tiles: [...low.querySelectorAll(".ord-tile")].map(at).join(" "), tall: document.documentElement.scrollHeight - innerHeight };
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
  for (const [k, [order, red]] of CASES[p].entries()) {
    const note = (text) => problems.push(`${tag} #${k + 1}: ${text}`);
    const shot = (state) => out && page.screenshot({ path: path.join(out, `${tag}-${k + 1}-${state}.png`) });
    if (k === 2) await page.getByRole("button", { name: "Pinyin" }).click();
    const words = order.split(" ");
    const first = await measure(page);
    first.bad.forEach(note);
    for (const [i, w] of words.entries()) {
      await page.getByRole("button", { name: `Poner ${w}`, exact: true }).click();
      if (i === 1) await shot("a-media");
      const now = await measure(page);
      now.bad.forEach(note);
      if (now.fixed !== first.fixed || now.tiles !== first.tiles) note(`al poner ${w} se mueve algo`);
    }
    // Quitar la segunda y volver a ponerla: entra en el mismo sitio, no al final.
    await page.getByRole("button", { name: `Quitar ${words[1]}`, exact: true }).click();
    await page.getByRole("button", { name: `Poner ${words[1]}`, exact: true }).click();
    const line = (await page.locator("[data-ord-line] .ord-zh").allTextContents()).join(" ");
    if (line !== order) note(`tras corregir en medio quedó ${line}`);
    await page.getByRole("button", { name: "Comprobar" }).click();
    await page.getByRole("status").waitFor();
    const after = await measure(page);
    await shot("b-respondida");
    checked++;
    after.bad.forEach(note);
    if (after.fixed !== first.fixed) note("se mueve algo al corregir");
    if (after.tall > 0 && height >= 640) note(`la página crece ${after.tall} px`);
    const marked = (await page.locator("[data-ord-line][data-move] .ord-zh").allTextContents()).join(" ");
    if (!red.split("|").some((r) => r.split(" ").sort().join() === marked.split(" ").sort().join())) note(`en rojo «${marked}», se esperaba «${red}»`);
    if (!(await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).evaluate((e) => e === document.activeElement))) note("el foco no pasa a «Siguiente»");
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => Object.keys(CASES).flatMap((p) => [[w, h, false, p], [w, h, true, p]]));
await Promise.all(Array.from({ length: 5 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => problems.push(`${j}: ${e.message.split("\n")[0]}`)); }));

// Con movimiento: al corregir viajan solo las piezas que cambian de sitio, y terminan en él.
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=ordenar-largas`);
  await page.waitForLoadState("networkidle");
  for (const w of CASES["ordenar-largas"][0][0].split(" ")) await page.getByRole("button", { name: `Poner ${w}`, exact: true }).click();
  await page.getByRole("button", { name: "Comprobar" }).click();
  const moving = await page.locator("[data-ord-answer] .ord-zh").evaluateAll(async (all) => { const m = all.filter((e) => e.getAnimations().length); await Promise.all(m.flatMap((e) => e.getAnimations().map((a) => a.finished))); return { words: m.map((e) => e.textContent).join(" "), still: m.every((e) => getComputedStyle(e).transform === "none") }; });
  if (moving.words !== "在 球场" || !moving.still) problems.push(`movimiento: ${JSON.stringify(moving)}`);
}
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} frases respondidas, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
