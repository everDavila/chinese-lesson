// «Teclear»: recorre la tanda de ejemplo con cada clase de respuesta (todo bien, falla el pinyin, fallan los caracteres, falla
// todo, algo que no se parece y la palabra en chino) y comprueba que no se mueve nada, que nada se corta y qué se dice.
// Uso: node tests/scripts/teclear-cuaderno.mjs [puerto=3096] [carpeta de capturas]   MOTOR=webkit, ANCHOS=360,390 para partirlo.
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=teclear.
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !only || only.includes(w));
const WORDS = [["酒店", ["jiu", "dian"]], ["教室", ["jiao", "shi"]], ["坐", ["zuo"]], ["女儿", ["nv", "er"]], ["一点儿", ["yi", "dian", "r"]], ["一边", ["yi", "bian"]], ["图书馆", ["tu", "shu", "guan"]], ["聊", ["liao"]]];
const KINDS = ["bien", "pinyin", "caracteres", "todo", "otra", "chino", "chino-mal"];
const problems = new Set();
let checked = 0;
const places = (page) => page.evaluate(() => [".tec-zh", ".tec-es", ".tec-line", ".tec-work"].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY)).join());
const measure = (page) => page.evaluate(() => {
  const bad = [];
  const box = (e) => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  for (const e of document.querySelectorAll(".tec-syl, .tec-chars button, .tec-why, .tec-miss")) if (box(e).left < -1 || box(e).right > innerWidth + 1) bad.push(`fuera: ${e.textContent}`);
  const line = document.querySelector("p.tec-line");
  if (line && [...line.querySelectorAll(".tec-syl")].reduce((n, e) => n + box(e).width, 0) > box(line).width + 1) bad.push(`el renglón no cabe: ${line.textContent}`);
  for (const b of document.querySelectorAll(".tec button, .tec input, .tec-undo button, [role=status] button")) if (box(b).width < 47.5 || box(b).height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel}`);
  const panel = document.querySelector("[role=status] p");
  if (panel && box(panel).height > 76) bad.push(`panel largo: ${panel.textContent}`);
  const gap = document.querySelector(".tec-gap");
  if (new Set([...gap.children].map((e) => Math.round(box(e).top))).size > 1) bad.push("el hueco se parte entre renglones");
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, kind) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(15_000);
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/va\.vercel-scripts\.com|\/_vercel\//.test(m.location().url)) problems.add(`${tag}: error en la consola: ${m.text().slice(0, 160)}`); });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=teclear`, { waitUntil: "networkidle" });
  // Antes de que React tome el campo, lo escrito no llega a ningún lado.
  await page.waitForFunction(() => Object.keys(document.querySelector("#type-word-answer") ?? {}).some((k) => k.startsWith("__react")));
  const shot = (name) => out && page.screenshot({ path: `${out}/teclear-${name}-${tag}.png`, style: "nextjs-portal { display: none }" });
  for (const [i, [word, want]] of WORDS.entries()) {
    const about = `${tag}, ${word}, ${kind}`;
    const note = (t) => problems.add(`${about}: ${t}`);
    const input = page.locator("#type-word-answer");
    await input.waitFor();
    if (await page.locator(".tec-zh").evaluate((e) => e.getBoundingClientRect().top < 0)) note("la frase empieza escondida arriba");
    const before = await places(page);
    for (const b of await measure(page)) note(`antes: ${b}`);
    if (kind === "bien") await shot(`${i + 1}-inicial`);
    const badSound = kind === "pinyin" || kind === "todo";
    const typed = kind === "otra" ? "hospital" : kind === "chino" ? word : kind === "chino-mal" ? "学校" : [...want.slice(0, -1), badSound ? `${want.at(-1)}g` : want.at(-1)].join("");
    await input.fill(typed);
    await input.press("Enter");
    await page.locator("p.tec-line").waitFor();
    const chars = page.locator(".tec-chars button");
    const wrongChars = kind === "caracteres" || kind === "todo";
    const missed = [];
    for (let k = 0; await chars.count(); k++) {
      if (before !== await places(page)) note("se mueve al elegir");
      for (const b of await measure(page)) note(`al elegir: ${b}`);
      if (k === 0) await shot(`${i + 1}-${kind}-elegir`);
      const options = await chars.allTextContents();
      const step = await page.locator("#type-word-step").innerText();
      const at = Number(step.match(/Carácter (\d)/)?.[1] ?? 1) - 1;
      const pick = wrongChars ? options.find((o) => o !== [...word][at]) : [...word][at];
      if (pick !== [...word][at]) missed.push(pick);
      await chars.nth(options.indexOf(pick)).click();
      // La primera vez se deshace y se vuelve a elegir: tiene que quedar igual.
      const undo = page.getByRole("button", { name: "Borrar el último" });
      if (k === 0 && await undo.count()) { await undo.click(); await chars.nth(options.indexOf(pick)).click(); }
    }
    await page.locator(".tec-why").waitFor();
    checked++;
    if (before !== await places(page)) note("se mueve al corregir");
    for (const b of await measure(page)) note(b);
    const status = await page.locator("[role=status] p").innerText();
    const why = (await page.locator(".tec-why").innerText()).replace(/\s+/g, " ");
    const soundOk = !["pinyin", "todo", "otra", "chino-mal"].includes(kind);
    const title = soundOk && !missed.length ? "¡Bien!" : soundOk ? "Casi: el pinyin estaba bien" : kind === "pinyin" && want.length > 1 ? "Casi: los caracteres estaban bien" : "No era esa";
    if (!status.includes(title)) note(`dice «${status}»`);
    if ((await page.locator(".tec-miss").count()) !== missed.length) note(`explica ${await page.locator(".tec-miss").count()} de ${missed.length} caracteres`);
    if (soundOk === /Escribiste|Faltó/.test(why)) note(`explicación del pinyin: ${why}`);
    if (await page.locator(".tec-gap .cua-cell").allInnerTexts().then((t) => t.map((x) => x.trim()).join("")) !== word) note("el hueco no muestra la palabra");
    if (out && width === 390 && !dark) console.log(`${kind.padEnd(10)} ${typed} | ${status.replace(/\s+/g, " ")} | ${why}`);
    await shot(`${i + 1}-${kind}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}
// En oscuro cambia el color, no la forma: ahí bastan las dos respuestas con más cosas en pantalla.
const jobs = SIZES.flatMap((s) => [...KINDS.map((k) => () => run(s, false, k)), ...["bien", "todo"].map((k) => () => run(s, true, k))]);
// Tres páginas a la vez: con más, un equipo con poca memoria agota los tiempos.
await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => problems.add(e.message.split("\n")[0])); }));
await browser.close();
console.log(problems.size ? [...problems].join("\n") : "Sin problemas");
console.log(`${checked} respuestas comprobadas, ${problems.size} avisos`);
process.exit(problems.size ? 1 : 0);
