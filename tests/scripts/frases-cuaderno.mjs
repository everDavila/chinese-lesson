// «Frases»: elige cada respuesta posible de la tanda de ejemplo, en claro y oscuro, y comprueba que al corregir no se mueve
// ninguna, que nada se corta y que al fallar están las dos frases con lo que cambia en tinta.
// Uso: node tests/scripts/frases-cuaderno.mjs [puerto=3096] [carpeta de capturas]   MOTOR=webkit, ANCHOS=360,390 para partirlo.
// Sin sesión ni base: usa /lab/xiaomo/pilot?p=frases.
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
const only = process.env.ANCHOS?.split(",").map(Number);
const SIZES = [[320, 640], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !only || only.includes(w));
const problems = new Set();
let checked = 0;
const places = (page) => page.locator(".cua-opt").evaluateAll((all) => all.map((b) => [b, b.querySelector(".cua-main")].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(); }).join(" ")).join("|"));
const measure = (page) => page.evaluate(() => {
  const bad = [];
  const box = (e) => e.getBoundingClientRect();
  const inside = (e, parent) => box(e).top >= box(parent).top - 1 && box(e).bottom <= box(parent).bottom + 1 && box(e).right <= box(parent).right + 1;
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  for (const t of document.querySelectorAll(".cua-opt .cua-main")) {
    if (!inside(t, t.parentElement)) bad.push(`traducción cortada: ${t.textContent}`);
    if (box(t).right > box(t.parentElement.querySelector(".cua-mark")).left) bad.push(`la traducción pisa la marca: ${t.textContent}`);
  }
  for (const p of document.querySelectorAll(".oir-phrase")) if (!inside(p.firstElementChild, p)) bad.push(`frase cortada: ${p.innerText}`);
  const [ask, opts] = [".oir-ask", ".oir-opts"].map((s) => box(document.querySelector(s)));
  if (innerWidth < 1024 && ask.bottom > opts.top + 1) bad.push("las frases pisan las respuestas");
  const panel = document.querySelector("[role=status] p");
  if (panel && box(panel).height > 76) bad.push(`panel largo: ${panel.textContent}`);
  for (const b of document.querySelectorAll("main button, [role=status] button")) if (box(b).width < 47.5 || box(b).height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel}`);
  return bad;
});

const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
async function run([width, height], dark, choice) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  const tag = `${width}-${dark ? "oscuro" : "claro"}`;
  page.on("pageerror", (e) => problems.add(`${tag}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/va\.vercel-scripts\.com|\/_vercel\//.test(m.location().url)) problems.add(`${tag}: error en la consola: ${m.text().slice(0, 160)}`); });
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=frases`, { waitUntil: "networkidle" });
  // En WebKit la red se calma antes de que React tome los botones, y ese primer toque se pierde.
  await page.waitForFunction(() => Object.keys(document.querySelector(".cua-opt") ?? {}).some((k) => k.startsWith("__reactProps")));
  const shot = (name) => out && page.screenshot({ path: `${out}/frases-${name}-${tag}.png`, style: "nextjs-portal { display: none }" });
  for (let i = 0, last = false; !last; i++) {
    const about = `${tag}, pregunta ${i + 1}, opción ${choice + 1}`;
    await page.locator(".voz-drop").waitFor();
    for (const b of await measure(page)) problems.add(`${about}, antes: ${b}`);
    const before = await places(page);
    if (choice === 0) await shot(`${i + 1}-inicial`);
    await page.locator(".cua-opt").nth(choice).click();
    await page.locator(".oir-phrase").first().waitFor();
    await page.mouse.move(0, 0);
    checked++;
    if (before !== await places(page)) problems.add(`${about}: se mueven las respuestas`);
    for (const b of await measure(page)) problems.add(`${about}: ${b}`);
    const wrong = await page.locator(".cua-opt[data-state=wrong]").count();
    const phrases = page.locator(".oir-phrase");
    if (await phrases.count() !== 1 + wrong) problems.add(`${about}: faltan frases`);
    for (let k = 0; k <= wrong; k++) if (!(await phrases.nth(k).locator(".oir-zh strong").count())) problems.add(`${about}: nada resaltado en la frase ${k + 1}`);
    await shot(`${i + 1}-${wrong ? `fallo${choice}` : "acierto"}`);
    const go = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
    last = (await go.textContent()) === "Terminar";
    await go.click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}
const jobs = SIZES.flatMap((s) => [false, true].flatMap((dark) => [0, 1, 2].map((c) => () => run(s, dark, c))));
// Tres páginas a la vez: con más, un equipo con poca memoria agota los tiempos.
await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => problems.add(e.message.split("\n")[0])); }));
await browser.close();
console.log(problems.size ? [...problems].join("\n") : "Sin problemas");
console.log(`${checked} respuestas comprobadas, ${problems.size} avisos`);
process.exit(problems.size ? 1 : 0);
