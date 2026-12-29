// «Escribir» (D47) sin sesión, en /lab/xiaomo/pilot?p=escribir: escribe con el mouse siguiendo la línea central de cada
// trazo. Comprueba el recorrido (guía, memoria, fallo, «No me sale», repetir, reforzar), que nada se corte ni se mueva
// al corregir, que todo lo tocable mida 48 px y que la valoración salga de los fallos.
// Con PALABRAS=把,不久 mide solo cómo caben esas; ANCHOS=360,390 limita los tamaños.
// Uso: node tests/scripts/escribir-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari)
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]];
const URL_ = `http://localhost:${port}/es/lab/xiaomo/pilot?p=escribir`;
const strokes = (c) => JSON.parse(readFileSync(`public/hanzi-writer/${c}.json`, "utf8")).medians;
const problems = [];
let checked = 0;
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();

const measure = (page) => page.evaluate(() => {
  const bad = [];
  const at = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width].map(Math.round).join(); };
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  for (const e of document.querySelectorAll(".esc-ask, .esc-es, .esc-sub, .esc-say, .esc-cells, .esc-cell, .esc-why, .esc-under")) if ((e.className !== "esc-say" && e.scrollWidth > e.clientWidth + 1) || (getComputedStyle(e).display !== "inline" && e.scrollHeight > e.clientHeight + 6)) bad.push(`se corta .${e.className} ${e.textContent.slice(0, 25)}`);
  for (const b of document.querySelectorAll("header:has([role=progressbar]) :is(button, a), main button, .sticky.bottom-0 button")) { const r = b.getBoundingClientRect(); if (r.width < 47.5 || r.height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  const box = document.querySelector(".esc-box").getBoundingClientRect();
  if (box.width < 200) bad.push(`casilla de ${Math.round(box.width)} px`);
  return { bad, fixed: `${at(document.querySelector(".esc-ask"))} ${at(document.querySelector(".esc-box"))}`, tall: document.documentElement.scrollHeight - innerHeight };
});

async function open(width, height, dark, query = "") {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.setDefaultTimeout(20_000);
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.push(`${tag}: ${e.message}`));
  await page.goto(URL_ + query);
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  await page.locator(".esc-box svg svg, .esc-box [role=application] svg").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  return { page, tag, note: (text) => problems.push(`${tag}${query}: ${text}`) };
}
const button = (page, name) => page.getByRole("button", { name, exact: true });
async function draw(page, median) {
  const pad = page.locator(".esc-box [role=application]");
  await pad.scrollIntoViewIfNeeded();
  const r = await pad.boundingBox();
  const scale = (r.width * 0.88) / 1024;
  const points = median.map(([x, y]) => [r.x + r.width * 0.06 + x * scale, r.y + r.width * 0.06 + (900 - y) * scale]);
  await page.mouse.move(...points[0]);
  await page.mouse.down();
  for (const p of points) await page.mouse.move(...p, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(60);
}
/** Escribe la palabra; `miss`: [carácter, trazo, veces] que se falla con una raya que no es. */
async function write(page, word, miss) {
  const chars = [...word];
  for (const [i, c] of chars.entries()) {
    await page.getByRole("application", { name: `Casilla ${i + 1} de ${chars.length}`, exact: false }).locator("svg").first().waitFor();
    await page.waitForTimeout(120);
    for (const [s, median] of strokes(c).entries()) {
      for (let k = 0; miss?.[0] === i && miss[1] === s && k < miss[2]; k++) await draw(page, [[950, -60], [930, 60], [960, -40]]);
      await draw(page, median);
    }
  }
}
const panel = (page) => page.locator(".sticky.bottom-0[role=status]");

async function journey(width, height, dark) {
  const { page, tag, note } = await open(width, height, dark);
  const shot = (n) => out && page.screenshot({ path: `${out}/${tag}-${n}.png` });
  const expect = async (what, locator, text) => { const got = (await locator.innerText()).replace(/\s+/g, " "); if (!got.includes(text)) note(`${what}: «${got}», se esperaba «${text}»`); };
  const step = async (name) => { const m = await measure(page); m.bad.forEach((b) => note(`${name}: ${b}`)); checked++; await shot(name); return m; };
  const say = page.locator(".esc-say");
  // 1. Nueva: con guía, sin fallos.
  await expect("aviso", say, "Palabra nueva");
  if ((await button(page, "Quitar guía").getAttribute("aria-pressed")) !== "true") note("la nueva no trae la guía");
  if ((await page.locator("main").innerText()).includes("水")) note("la respuesta está a la vista");
  let before = await step("1-nueva");
  await write(page, "水");
  await panel(page).waitFor();
  await expect("calcada", panel(page), "¡Bien! La próxima, de memoria");
  let after = await step("2-bien");
  if (after.fixed !== before.fixed) note(`se mueve al corregir: ${before.fixed} → ${after.fixed}`);
  // Repetirla es de memoria y con el trazo 2 fallado dos veces.
  await page.getByRole("button", { name: "Escribirla otra vez" }).click();
  await expect("aviso al repetir", say, "Escríbela de memoria");
  await write(page, "水", [0, 1, 2]);
  await panel(page).waitFor();
  await expect("un trazo", panel(page), "¡Bien! Mira el trazo en rojo");
  await expect("por qué", page.locator(".esc-why"), "Trazo 2: va a la derecha y luego baja a la izquierda.");
  await step("3-fallo");
  await button(page, "Siguiente").click();
  // 2. Dos caracteres, de memoria, con ocho fallos: hay que reforzarla.
  await button(page, "Quitar guía").click();
  await page.waitForTimeout(500);
  before = await step("4-dos");
  await write(page, "朋友", [1, 1, 12]);
  await panel(page).waitFor();
  await expect("muchos fallos", panel(page), "Repasa el trazo en rojo");
  await expect("por qué", page.locator(".esc-why"), "友, trazo 2: baja a la izquierda.");
  after = await step("5-reforzar");
  if (after.fixed !== before.fixed) note(`se mueve al corregir: ${before.fixed} → ${after.fixed}`);
  await button(page, "Siguiente").click();
  // 3. «No me sale»: se dibuja, se copia una y se puede seguir sin copiar el resto.
  await button(page, "No me sale").click();
  await expect("al mostrarla", say, "Mira el orden");
  await button(page, "Seguir").waitFor();
  await expect("después", say, "Ahora tú");
  await step("6-mostrada");
  await button(page, "Seguir").click();
  await expect("mostrada", panel(page), "Te la mostré: vuelve pronto");
  await step("7-tres");
  await button(page, "Siguiente").click();
  await write(page, "不好意思");
  await panel(page).waitFor();
  await step("8-cuatro");
  await button(page, "Terminar").click();
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await expect("resultado", page.locator(".fin-score"), "2 de 4 bien escritas");
  await shot("9-final");
  // Reforzar: solo las dos, de memoria.
  await page.getByRole("button", { name: "Reforzar 2 palabras" }).click();
  await expect("refuerzo", say, "Escríbela de memoria");
  await write(page, "朋友");
  await panel(page).waitFor();
  await expect("refuerzo bien", panel(page), "¡Bien! Sin fallos");
  await page.close();
}

/** Las palabras y oraciones más largas del temario: que quepan, sin escribirlas. */
async function longest(width, height, words) {
  const { page, note } = await open(width, height, false, `&palabras=${encodeURIComponent(words.join(","))}`);
  for (let i = 0; i < words.length; i++) {
    const before = await measure(page);
    before.bad.forEach((b) => note(`${words[i]}: ${b}`));
    if (before.tall > 0) note(`${words[i]}: al escribir hay que desplazar ${before.tall} px`);
    await button(page, "No me sale").click();
    await button(page, "Seguir").click();
    const after = await measure(page);
    after.bad.forEach((b) => note(`${words[i]} corregida: ${b}`));
    if (after.fixed !== before.fixed) note(`${words[i]}: se mueve ${before.fixed} → ${after.fixed}`);
    checked += 2;
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.close();
}

const only = process.env.ANCHOS?.split(",").map(Number);
const sizes = SIZES.filter(([w]) => !only || only.includes(w));
const LONG = (process.env.PALABRAS ?? "").split(",").filter(Boolean);
const lots = Array.from({ length: Math.ceil(LONG.length / 6) }, (_, i) => LONG.slice(i * 6, i * 6 + 6));
const jobs = LONG.length ? sizes.flatMap(([w, h]) => lots.map((words) => () => longest(w, h, words))) : sizes.flatMap(([w, h]) => [false, true].map((dark) => () => journey(w, h, dark)));
// De tres en tres: más a la vez y los trazos llegan tarde.
await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < jobs.length; i += 3) await jobs[i]().catch((e) => problems.push(`recorrido ${i}: ${e.message.split("\n").slice(0, 3).join(" ")}`)); }));
await browser.close();
console.log([...new Set(problems)].join("\n") || "Sin problemas", `\n${checked} pantallas medidas`);
process.exit(problems.length ? 1 : 0);
