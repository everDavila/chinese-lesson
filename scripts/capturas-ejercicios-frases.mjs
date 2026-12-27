// Recorre «Escucha la frase» y «Teclea la palabra» (/lab, sin sesión) y toma capturas para la bitácora.
// Comprueba: tanda de 10, acierto y fallo, los tres caminos de Teclea (pinyin mal, caracteres mal, palabra
// en chino), que el audio pedido exista, el final con refuerzo, otra tanda, y que nada desborde ni dé error.
// Uso: node scripts/capturas-ejercicios-frases.mjs [puerto] [carpeta-de-salida]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3057";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
mkdirSync(out, { recursive: true });
// Sin exigir un toque, para poder comprobar lo que suena solo al entrar.
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };

// La respuesta correcta sale de las propias props: se lee de React para no depender del azar de la tanda.
const props = (page) => page.evaluate(() => {
  const main = document.querySelector("main h1");
  let fiber = main[Object.keys(main).find((k) => k.startsWith("__reactFiber$"))];
  while (fiber && !fiber.memoizedProps?.questions) fiber = fiber.return;
  return fiber.memoizedProps.questions;
});

async function run({ slug, theme, width, level }) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: theme });
  await context.addInitScript((t) => localStorage.setItem("theme", t), theme);
  // Si suena la voz del navegador en vez de la de Xiaoxiao, queda anotado.
  await context.addInitScript(() => { window.robot = []; const speak = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = (u) => { window.robot.push(u.text); speak(u); }; });
  const page = await context.newPage();
  const tag = `${slug}-hsk${level}-${width}${theme === "dark" ? "-oscuro" : ""}`;
  const errors = [];
  const audio = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  page.on("response", (r) => r.url().includes("/audio/azure/") && audio.push(r.status()));
  const shot = (name) => page.screenshot({ path: `${out}/${tag}-${name}.png` });
  const next = () => page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  await page.goto(`http://localhost:${port}/es/lab/${slug}?nivel=${level}`);
  await page.locator("main h1").waitFor();
  await page.waitForFunction(() => Object.keys(document.querySelector("main h1")).some((k) => k.startsWith("__reactFiber$")));
  // El robot va más rápido que una persona: se espera a la lista de audios, salvo en lo que suena solo.
  if (slug === "teclea-la-palabra") await page.waitForFunction(() => localStorage.getItem("renshi:audios-voz:v3"), null, { timeout: 15000 });
  const questions = await props(page);
  check(questions.length === 10, `${tag}: ${questions.length} preguntas`);

  for (const [i, q] of questions.entries()) {
    if (slug === "escucha-la-frase") {
      check((await page.locator("main").innerText()).includes(q.card.zh) === false, `${tag}: la frase se ve antes de responder`);
      if (i === 0) {
        for (let k = 0; k < 40 && !audio.length; k++) await page.waitForTimeout(100);
        check(audio.length > 0, `${tag}: la primera frase no suena sola`);
        await shot("pregunta");
      }
      const target = i === 1 ? q.options.find((o) => o.zh !== q.card.zh) : q.card;
      await page.locator("main ul button", { hasText: target.es }).first().click();
      if (i < 2) await shot(i ? "fallo" : "acierto");
      check(await page.getByText(i === 1 ? "No era esa" : "¡Bien!").isVisible(), `${tag}: resultado de la ${i + 1}`);
    } else {
      const input = page.getByRole("textbox");
      const chars = [...q.card.hanzi];
      const wrongAt = q.syllables.findIndex((s) => s.options.length > 1);
      if (i === 0) await shot("pregunta");
      const mode = i === 1 ? "pinyin" : i === 2 && wrongAt >= 0 ? "caracteres" : i === 3 ? "palabra" : "bien";
      await input.fill(mode === "pinyin" ? "zzz" : mode === "palabra" ? q.card.hanzi : q.syllables.map((s) => s.typed).join(""));
      await input.press("Enter");
      if (mode === "bien" || mode === "caracteres") {
        for (const [k, s] of q.syllables.entries()) {
          if (s.options.length === 1) continue; // se rellena sola
          if (i === 0) await shot(`caracteres-${k + 1}`);
          const c = mode === "caracteres" && k === wrongAt ? s.options.find((o) => o !== chars[k]) : chars[k];
          await page.getByRole("group").getByRole("button", { name: c, exact: true }).click();
        }
      }
      if (i < 3) await shot(["acierto", "fallo-pinyin", "fallo-caracteres"][i]);
      const expected = mode === "pinyin" ? "No era esa" : mode === "caracteres" ? "Casi: los caracteres" : "¡Bien!";
      check(await page.getByText(expected, { exact: true }).isVisible(), `${tag}: resultado de la ${i + 1} (${mode})`);
    }
    if (i === 0 && slug === "teclea-la-palabra") {
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: "Oír la frase" }).click();
      for (let k = 0; k < 40 && !audio.length; k++) await page.waitForTimeout(100);
      check(audio.length > 0, `${tag}: «Oír la frase» no suena`);
    }
    if (i === 0) check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag}: desborda`);
    await next();
  }
  await page.getByText("¡Práctica completada!").waitFor();
  const robot = await page.evaluate(() => window.robot);
  check(robot.length === 0, `${tag}: voz del navegador en ${robot.join(" / ")}`);
  await page.waitForTimeout(400);
  await shot("final");
  const summary = await page.getByText(/de 10 a la primera/).innerText();
  await page.getByRole("button", { name: /^Reforzar \d/ }).click();
  check(await page.getByText(/para reforzar/i).first().isVisible(), `${tag}: el refuerzo no abre`);
  // Otra tanda: de vuelta al final y a pedirla.
  await page.reload();
  await page.locator("main h1").waitFor();
  console.log(tag, "·", summary, "· audios", audio.length, [...new Set(audio)].join(), "· errores", errors.length, errors[0] ?? "");
  check(errors.length === 0, `${tag}: errores de consola`);
  check(audio.every((s) => s < 400), `${tag}: audio que falta`);
  await context.close();
}

const jobs = [];
for (const slug of ["escucha-la-frase", "teclea-la-palabra"]) {
  jobs.push({ slug, theme: "light", width: 390, level: 1 }, { slug, theme: "dark", width: 390, level: 2 }, { slug, theme: "light", width: 1366, level: 3 });
}
// De a tres: en paralelo tarda la mitad sin ahogar el servidor de desarrollo.
for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map((j) => run(j).catch((e) => check(false, `${j.slug} ${j.theme} ${j.width}: ${e.message.slice(0, 400)}`))));

// «Otras 10 frases» trae una tanda distinta y empieza de cero.
{
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(`http://localhost:${port}/es/lab/escucha-la-frase`);
  await page.waitForFunction(() => { const h = document.querySelector("main h1"); return h && Object.keys(h).some((k) => k.startsWith("__reactFiber$")); });
  const first = (await props(page)).map((q) => q.card.id).join();
  for (let i = 0; i < 10; i++) {
    await page.locator("main ul button").first().click();
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("button", { name: "Otras 10 frases" }).click();
  await page.getByText("1 / 10").waitFor({ timeout: 15000 }).catch(() => check(false, "«Otras 10 frases» no empieza otra tanda"));
  check((await props(page)).map((q) => q.card.id).join() !== first, "«Otras 10 frases» trae las mismas");
}
await browser.close();
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
