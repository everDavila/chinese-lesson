// «Tonos» como hoja de cuaderno (D40): comprueba, en varios tamaños, que no se adelanta el significado ni los hanzi, que
// cada tono pasa a la sílaba siguiente, que solo se señala la que falló, que sale la otra palabra (买 / 卖), que nada se
// corta, que el renglón no se mueve al corregir, que se puede volver y que todo lo tocable mide 48 px o más.
// Uso: node tests/scripts/tonos-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari)
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=tonos-largas.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const URL = `http://localhost:${port}/es/lab/xiaomo/pilot?p=tonos-largas`;
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]];
// En orden: hanzi, tonos que se tocan, lo que queda escrito, las sílabas en rojo, el panel, el porqué y la otra palabra.
const CASES = [
  ["买", "4", "mài", "mài", "No era ese", "买 va en 3.er tono, no en 4.º.", "En 4.º tono sería otra palabra: 卖 mài, vender."],
  ["眼睛", "31", "yǎn jīng", "jīng", "1 de 2 bien", "睛 no lleva tono aquí: es neutro, jing."],
  ["女儿", "32", "nǚ ér", "", "¡Bien!", "Así suena 女儿."],
  ["一点儿", "13", "yī diǎnr", "yī", "1 de 2 bien", "一 sola es yī; aquí, delante de 点, suena yì."],
  ["出租车", "145", "chū zù che", "zù che", "1 de 3 bien", "租 va en 1.er tono, no en 4.º. 车 sí lleva tono: es chē, 1.er tono."],
  ["不要", "42", "bù yáo", "bù yáo", "No eran esos", "不 sola es bù; aquí, delante de 要, suena bú. 要 va en 4.º tono, no en 2.º."],
  ["人工智能", "2142", "rén gōng zhì néng", "", "¡Bien!", "Así suena 人工智能."],
  ["谁", "2", "shéi", "", "¡Bien!", "Así suena 谁."],
  ["双重", "12", "shuāng chóng", "", "¡Bien!", "Así suena 双重."],
  ["一起", "43", "yì qǐ", "", "¡Bien!", "Así suena 一起."],
  ["水", "4", "shuì", "shuì", "No era ese", "水 va en 3.er tono, no en 4.º.", "En 4.º tono sería otra palabra: 睡 shuì, dormir."],
];
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;

const measure = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top + scrollY, right: r.right, bottom: r.bottom + scrollY, width: r.width, height: r.height }; };
  const bad = [];
  const main = box(document.querySelector("main"));
  for (const e of document.querySelectorAll(".ton-q, .voz-drop, .pin-word, .pin-line, .pin-syl, .ton-keys button, .pin-why, .pin-ex, .pin-ex p")) { const r = box(e); if (r.left < main.left - 1 || r.right > main.right + 1 || r.bottom > main.bottom + 1) bad.push(`se sale «${e.textContent.trim().slice(0, 30)}»`); }
  for (const e of document.querySelectorAll(".ton-keys button, .pin-word")) if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) bad.push(`no cabe «${e.textContent.trim().slice(0, 30)}»`);
  for (const e of document.querySelectorAll(".pin-syl > span:first-child, .ton-q h1")) if (e.scrollWidth > e.clientWidth + 1) bad.push(`se corta «${e.textContent}»`);
  for (const b of document.querySelectorAll("header button, header a, main button, .sticky button")) { const r = box(b); if (r.width < 47.5 || r.height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  const line = box(document.querySelector(".pin-line"));
  return { bad, line: [line.left, line.top, line.width, line.height].map(Math.round).join(), tall: document.documentElement.scrollHeight - innerHeight };
});

async function open(width, height, dark) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => problems.push(`${width}: ${e.message}`));
  await page.goto(URL);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // La franja de laboratorio y el pie no existen en Practicar: sin ellos, el alto es el de la pantalla real.
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  return page;
}
const text = (page, css) => page.locator(css).allTextContents().then((all) => all.map((t) => t.replace(/\u00a0/g, " ").trim()).join(" "));

async function run(width, height, dark) {
  const page = await open(width, height, dark);
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
  for (const [hanzi, tones, shown, red, title, why, twin = ""] of CASES) {
    const note = (t) => problems.push(`${tag} ${hanzi}: ${t}`);
    const shot = (state) => out && page.screenshot({ path: path.join(out, `${tag}-${hanzi}-${state}.png`) });
    await page.locator(".voz-drop").waitFor();
    if (/\p{Script=Han}/u.test(await page.locator("main").textContent())) note("los hanzi se ven antes de responder");
    const before = await measure(page);
    before.bad.forEach(note);
    if (before.tall > 0 && height >= 640) note(`antes de responder hay que deslizar ${before.tall} px`);
    await shot("a-pregunta");
    for (let k = 0; k < tones.length; k++) {
      const on = await page.locator(".pin-syl").evaluateAll((all) => all.findIndex((b) => b.getAttribute("aria-current")));
      if (on !== k) note(`la sílaba en turno es la ${on + 1}, se esperaba la ${k + 1}`);
      await page.locator(".ton-keys button").nth(tones[k] - 1).click();
    }
    if (tones.length > 1) {
      if ((await text(page, ".pin-syl")) !== shown) note(`quedó «${await text(page, ".pin-syl")}»`);
      await page.getByRole("button", { name: "Comprobar" }).click();
    }
    await page.getByRole("status").waitFor();
    const after = await measure(page);
    checked++;
    after.bad.forEach(note);
    if (after.line !== before.line) note(`se mueve el renglón: ${before.line} → ${after.line}`);
    if (after.tall > 0 && height >= 760) note(`la página crece ${after.tall} px`);
    await shot("b-respondida");
    if ((await text(page, ".pin-syl[data-state=wrong] > span:first-child")) !== red) note(`en rojo «${await text(page, ".pin-syl[data-state=wrong] > span:first-child")}»`);
    if (!(await page.getByRole("status").textContent()).includes(title)) note(`el panel no dice «${title}»`);
    if ((await text(page, ".pin-why:not(.ton-twin) p")) !== why) note(`dice «${await text(page, ".pin-why:not(.ton-twin) p")}»`);
    if ((await text(page, ".ton-twin p")) !== twin) note(`la otra palabra: «${await text(page, ".ton-twin p")}»`);
    if (!(await text(page, ".pin-word .cua-row")).includes(hanzi)) note("no salen los hanzi al corregir");
    if (!(await next.evaluate((e) => e === document.activeElement))) note("el foco no pasa a «Siguiente»");
    await next.click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}

// Con teclado (1–5 y Enter), corregir una sílaba tocándola y volver a la palabra anterior sin perder lo respondido.
async function keyboard() {
  const page = await open(390, 844, false);
  const back = page.getByRole("button", { name: "Palabra anterior" });
  const expect = async (what, got, want) => { if (got !== want) problems.push(`teclado, ${what}: «${got}», se esperaba «${want}»`); };
  await expect("volver en la primera", await back.count(), 0);
  await page.keyboard.press("3");
  await page.getByRole("status").getByText("¡Bien!").waitFor();
  await page.keyboard.press("Enter");
  await page.locator(".voz-drop").waitFor();
  await page.keyboard.press("Enter"); // sin tonos no comprueba
  await page.keyboard.press("2");
  await page.keyboard.press("5");
  await page.locator(".pin-syl").first().click();
  await page.keyboard.press("3");
  await expect("tras corregir la primera", await text(page, ".pin-syl"), "yǎn jing");
  await back.click();
  await page.getByRole("status").waitFor();
  await expect("la anterior", await text(page, ".pin-word .cua-row"), "买");
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect("se vuelve en blanco", await text(page, ".pin-syl"), "yan jing");
  await page.locator("body").press("3");
  await page.keyboard.press("5");
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Enter");
  await page.getByRole("status").getByText("¡Bien!").waitFor();
  await expect("el Enter no salta la explicación", await text(page, ".pin-word .cua-row"), "眼睛");
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => [[w, h, false], [w, h, true]]);
await Promise.all([keyboard().catch((e) => problems.push(`teclado: ${e.message.split("\n")[0]}`)), ...Array.from({ length: 5 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => problems.push(`${j}: ${e.message.split("\n")[0]}`)); })]);
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} palabras respondidas, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
