// «Parejas» como tabla de cuaderno (D41): comprueba, en varios tamaños, que sobra un significado, que al fallar dice qué no
// es y se queda marcado, que al acertar sale la oración, que la ronda espera, que nada se corta, que ningún renglón se
// mueve y que todo lo tocable mide 48 px o más.
// Uso: node tests/scripts/parejas-cuaderno.mjs [puerto] [carpeta de capturas]     (MOTOR=webkit para el motor de Safari; ANCHOS=360,390 para solo esos)
// Sin sesión: usa /lab/xiaomo/pilot?p=parejas-largas (una ronda de siete) y ?p=parejas20 (cuatro de cinco).
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const [port = "3000", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const SIZES = [[320, 568], [360, 640], [390, 844], [768, 1024], [1024, 768], [1280, 800], [1600, 900]].filter(([w]) => !process.env.ANCHOS || process.env.ANCHOS.split(",").includes(String(w)));
const browser = await (process.env.MOTOR === "webkit" ? webkit : chromium).launch();
const problems = [];
let checked = 0;

const measure = (page) => page.evaluate(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top + scrollY, right: r.right, bottom: r.bottom + scrollY, width: r.width, height: r.height }; };
  const bad = [];
  for (const cell of document.querySelectorAll(".par li > *, .par-note")) {
    const c = box(cell);
    for (const e of cell.querySelectorAll("b, small, i, p")) { const r = box(e); if (r.top < c.top - 2 || r.bottom > c.bottom + 2 || r.left < c.left - 1 || r.right > c.right + 1) bad.push(`se sale «${e.textContent.slice(0, 30)}»`); }
  }
  for (const b of document.querySelectorAll("header button, header a, main button, .sticky button")) { const r = box(b); if (r.width < 47.5 || r.height < 47.5) bad.push(`menos de 48 px: ${b.textContent || b.ariaLabel} ${Math.round(r.width)}x${Math.round(r.height)}`); }
  if (document.documentElement.scrollWidth > innerWidth) bad.push("desborda a lo ancho");
  return { bad, rows: [...document.querySelectorAll(".par li")].map((e) => Math.round(box(e).top)).join(), tall: document.documentElement.scrollHeight - innerHeight };
});

async function run(width, height, dark, p, rounds) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
  page.on("console", (m) => { if (m.type() === "error" && !/va\.vercel-scripts\.com|\/_vercel\//.test(m.location().url)) problems.push(`${p} ${width}×${height}: error en la consola: ${m.text().slice(0, 120)}`); });
  page.setDefaultTimeout(12_000);
  const tag = `${p}-${width}-${dark ? "oscuro" : "claro"}`;
  const note = (t) => problems.push(`${tag}: ${t}`);
  page.on("pageerror", (e) => note(e.message));
  await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${p}`);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // La franja de laboratorio y el pie no existen en Practicar: sin ellos, el alto es el de la pantalla real.
  await page.addStyleTag({ content: "nextjs-portal, body > [role=note], body > footer { display: none !important; }" });
  const [left, right, said] = [page.locator("button.par-zh:enabled"), page.locator("button.par-es:enabled"), page.locator(".par-note")];
  for (let r = 0; r < rounds; r++) {
    const shot = (state) => out && page.screenshot({ path: path.join(out, `${tag}-${r}-${state}.png`) });
    const start = await measure(page);
    const look = async (when) => {
      const now = await measure(page);
      checked++;
      now.bad.forEach((b) => note(`${when}, ${b}`));
      if (now.rows !== start.rows) note(`${when}, se mueven los renglones`);
    };
    await look("al empezar");
    if (start.tall > 0 && p === "parejas20" && height >= 640) note(`al empezar hay que deslizar ${start.tall} px`);
    const pairs = await left.count();
    if ((await right.count()) !== pairs + 1) note("no sobra un significado");
    if (!(await said.innerText()).includes("Uno sobra")) note("no avisa que uno sobra");
    await shot("a-inicio");
    for (let k = 0; k < pairs; k++) {
      const hanzi = await left.first().locator("b").innerText();
      await left.first().click();
      await page.getByRole("button", { name: "Pista" }).click();
      const meaning = (await said.innerText()).match(/^Pista: .+ es «(.+)»\.$/)?.[1];
      if (!meaning) { note(`pista rara: ${await said.innerText()}`); break; }
      if (k === 1) await shot("b-pista");
      const good = right.filter({ has: page.locator("b").getByText(meaning, { exact: true }) });
      if ((await good.count()) !== 1) note(`«${meaning}» sale ${await good.count()} veces`);
      // Un fallo, y volver a tocar la palabra no la suelta. En la última pareja también se puede fallar.
      const other = right.filter({ hasNot: page.locator("b").getByText(meaning, { exact: true }) }).first();
      const not = await other.locator("b").innerText();
      await other.click();
      if (!(await said.innerText()).includes(`${hanzi} no es «${not}».`)) note(`al fallar dice «${await said.innerText()}»`);
      if ((await page.locator('.par [data-state="wrong"]').count()) !== 2) note("no quedan las dos en rojo");
      await look(`al fallar ${hanzi}`);
      if (k === 0) await shot("c-fallo");
      await left.first().click();
      if ((await left.first().getAttribute("aria-pressed")) !== "true") note(`${hanzi} se suelta tras el fallo`);
      await good.first().click();
      // La oración de ejemplo de 双重 no la contiene: solo prueba el largo.
      if (hanzi !== "双重" && !(await said.innerText()).includes(hanzi)) note(`al acertar ${hanzi} no sale su oración`);
      await look(`al acertar ${hanzi}`);
      if (k === 2) await shot("d-acierto");
    }
    if (!(await page.locator("li[data-spare] .par-zh b").innerText()).trim()) note("no dice de quién era el que sobraba");
    const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
    if (!(await next.evaluate((e) => e === document.activeElement))) note("el foco no pasa a «Siguiente»");
    await shot("e-final");
    await next.click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  await page.close();
}

const jobs = SIZES.flatMap(([w, h]) => [[w, h, false, "parejas-largas", 1], [w, h, true, "parejas-largas", 1], [w, h, w % 4 === 0, "parejas20", 4]]);
await Promise.all(Array.from({ length: 3 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => problems.push(`${j}: ${e.message.split("\n").filter((l) => /Error|exceeded|intercepts|closed/.test(l)).slice(0, 2).join(" ")}`)); }));
await browser.close();
console.log(problems.length ? [...new Set(problems)].join("\n") : "Sin problemas");
console.log(`${checked} momentos comprobados, ${problems.length} avisos`);
process.exitCode = problems.length ? 1 : 0;
