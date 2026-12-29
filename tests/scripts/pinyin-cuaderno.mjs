// «Pinyin» como hoja de cuaderno (D39): comprueba, en varios tamaños, que se escribe con botones, con números y con marcas,
// que solo se señala la sílaba que falló, que cada sílaba queda bajo sus caracteres (salvo en 320 px), que nada se corta, que ni la palabra ni
// el renglón se mueven al corregir y que todo lo tocable mide 48 px o más (44 en 320 px de ancho).
// Uso: node tests/scripts/pinyin-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari)
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=pinyin-largas.
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]];
// Lo que se teclea («|1» = botón del 1.er tono), lo que debe quedar escrito, las sílabas en rojo, el panel y el porqué.
const CASES = {
  眼睛: ["yan|3jing|1", "yǎnjīng", "jīng", "Casi: el tono", "睛 no lleva tono aquí: es neutro, jing."],
  女儿: ["nv|3er|2", "nǚér", "", "¡Bien!", "Así suena 女儿."],
  一点儿: ["yi1dian3r", "yīdiǎnr", "", "¡Bien!", "一 sola es yī; aquí, delante de 点, suena yì. Las dos valen."],
  出租车: ["chu1zhu1che1", "chūzhūchē", "zhū", "No era así", "租 se escribe zū, no zhū."],
  不要: ["bu2yao|4|4", "búyao", "yao", "Casi: el tono", "Falta el tono de 要: es yào, 4.º tono."],
  人工智能: ["ren gong1zhi4nen2", "ren gōngzhìnén", "ren nén", "No era así", "Falta el tono de 人: es rén, 2.º tono. 能 se escribe néng, no nén."],
  谁: ["shui2", "shuí", "", "¡Bien!", "También se lee shéi."],
  双重: ["zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz", null, "No era así", null],
};
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;

const measure = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top + scrollY, right: r.right, bottom: r.bottom + scrollY, width: r.width, height: r.height }; };
  const at = (e) => Object.values(box(e)).map(Math.round).join();
  const bad = [];
  const work = document.querySelector(".pin-work");
  const main = box(document.querySelector("main"));
  for (const e of work.querySelectorAll(".pin-line, .pin-syl, .pin-keys, .pin-help, .pin-why, .pin-ex, .pin-ex p")) { const r = box(e); if (r.left < main.left - 1 || r.right > main.right + 1 || r.bottom > main.bottom + 1) bad.push(`se sale «${e.textContent.trim().slice(0, 30)}»`); }
  const word = document.querySelector(".pin-word");
  if (word.scrollHeight > word.clientHeight + 1) bad.push("la palabra o su significado no caben");
  const min = innerWidth <= 340 ? 43.5 : 47.5;
  for (const b of document.querySelectorAll("header button, header a, main button, .sticky button")) { const r = box(b); if (r.width < min || r.height < min) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  // Cada sílaba, centrada bajo sus caracteres.
  const cells = [...document.querySelectorAll(".pin-word .cua-cell")].map(box);
  if (innerWidth > 340 && innerWidth < 1024) for (const line of work.querySelectorAll(".pin-syls")) {
    let k = 0;
    for (const s of line.querySelectorAll(".pin-syl")) {
      const w = Number(s.style.getPropertyValue("--w"));
      const mid = (cells[k].left + cells[k + w - 1].right) / 2;
      const r = box(s);
      if (Math.abs((r.left + r.right) / 2 - mid) > 9) bad.push(`«${s.textContent.trim().slice(0, 12)}» a ${Math.round((r.left + r.right) / 2 - mid)} px de sus caracteres`);
      k += w;
    }
  }
  const check = document.querySelector(".pin-check");
  return { bad, fixed: [document.querySelector(".pin-word .cua-row"), document.querySelector(".pin-line")].map(at).join(" "), check: check && Math.round(box(check).bottom), tall: document.documentElement.scrollHeight - innerHeight };
});

async function run(width, height, dark) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(12_000);
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.push(`${tag}: ${e.message}`));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=pinyin-largas`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // La franja de laboratorio y el pie no existen en Practicar: sin ellos, el alto es el de la pantalla real.
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  const input = page.locator("#pinyin-answer");
  const total = Object.keys(CASES).length;
  for (let k = 0; k < total; k++) {
    const hanzi = (await page.locator("main div[lang='zh-Hans']").first().textContent()).trim();
    const [keys, shown, red, title, why] = CASES[hanzi];
    const note = (text) => problems.push(`${tag} ${hanzi}: ${text}`);
    const shot = (state) => out && page.screenshot({ path: path.join(out, `${tag}-${hanzi}-${state}.png`) });
    if (!(await input.evaluate((e) => e === document.activeElement))) note("el campo no tiene el foco");
    if (await page.locator(".pin-keys button:enabled").count()) note("hay botones activos sin haber escrito");
    for (const bit of keys.match(/\|\d|[^|]/g)) {
      if (bit[0] === "|") await page.locator(".pin-keys button").nth(bit[1] - 1).click();
      else await page.keyboard.type(bit);
    }
    if (!(await input.evaluate((e) => e === document.activeElement))) note("un botón de tono quitó el foco");
    if ((await input.inputValue()) !== shown) note(`quedó «${await input.inputValue()}», se esperaba «${shown}»`);
    const before = await measure(page);
    before.bad.forEach(note);
    if (height === 640 && before.check > 390) note(`«Comprobar» acaba a ${before.check} px: lo taparía el teclado`);
    await shot("a-escrita");
    await page.keyboard.press("Enter");
    await page.getByRole("status").waitFor();
    const after = await measure(page);
    checked++;
    after.bad.forEach(note);
    if (after.fixed !== before.fixed) note(`se mueve la palabra o el renglón: ${before.fixed} → ${after.fixed}`);
    if (after.tall > 0 && height >= 760) note(`la página crece ${after.tall} px`);
    await shot("b-respondida");
    const marked = (await page.locator(".pin-syl[data-state=wrong] > span:first-child").allTextContents()).join(" ");
    if (red !== null && marked !== red) note(`en rojo «${marked}», se esperaba «${red}»`);
    if (!(await page.getByRole("status").textContent()).includes(title)) note(`el panel no dice «${title}»`);
    const said = await page.locator(".pin-why p").textContent();
    if (why && said !== why) note(`dice «${said}»`);
    const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
    if (!(await next.evaluate((e) => e === document.activeElement))) note("el foco no pasa a «Siguiente»");
    await next.click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}

// Corregir en medio: el botón cambia la sílaba donde está el cursor y el cursor no salta al final.
async function middle() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=pinyin-largas`);
  await page.waitForLoadState("networkidle");
  const input = page.locator("#pinyin-answer");
  await page.keyboard.type("yan2jing");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  await page.locator(".pin-keys button").nth(2).click();
  await page.keyboard.type("4");
  const got = await input.evaluate((e) => [e.value, e.selectionStart].join());
  if (got !== "yànjing,3") problems.push(`en medio: ${got}`);
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => [[w, h, false], [w, h, true]]);
await Promise.all([middle().catch((e) => problems.push(`en medio: ${e.message}`)), ...Array.from({ length: 5 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => problems.push(`${j}: ${e.message.split("\n")[0]}`)); })]);
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} palabras respondidas, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
