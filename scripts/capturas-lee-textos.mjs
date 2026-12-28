// «Lee un texto corto» (/es/lab/lee-un-texto, sin sesión): lee los tres textos, toca palabras, responde acertando y
// fallando, prende el pinyin, oye oraciones (con la voz pregenerada), comprueba la ayuda contada, la línea resaltada y
// que nada desborde, y captura cada pantalla.
// Uso: node scripts/capturas-lee-textos.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3079";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const { texts } = JSON.parse(readFileSync("contenido/lecturas/muestra.json", "utf8"));
const say = (x) => (typeof x === "string" ? x : x.pieces.join(""));
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(level, width, height, scheme) {
  const t = texts.find((x) => x.level === level);
  const tag = `hsk${level}-${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => localStorage.setItem("theme", s), scheme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // En local no existe el script de analítica de Vercel: su 404 no cuenta.
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/lee-un-texto?nivel=${level}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  const shot = (name, opts) => page.screenshot({ path: `${out}/lee-${tag}-${name}.png`, ...opts });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${where}: desborda`);
  const mp3 = [];
  page.on("response", (res) => res.url().endsWith(".mp3") && mp3.push([res.status(), res.url()]));
  const orphans = async (where) => {
    const bad = await page.locator("main p[lang='zh-Hans']").evaluateAll((ps) => ps.flatMap((p) => [...p.querySelectorAll("[data-sign]")].filter((s) => s.textContent !== "“" && s.getBoundingClientRect().left <= p.getBoundingClientRect().left + 4).map(() => p.textContent)));
    check(!bad.length, `${tag} ${where}: un signo empieza renglón en ${bad[0]}`);
  };
  const word = (zh) => page.locator("main button[aria-pressed]", { hasText: new RegExp(`^${zh}$`) }).first();

  await page.getByRole("heading", { name: "Lee el texto" }).waitFor();
  const body = await page.locator("main").innerText();
  check(!body.includes(t.lines[0].es), `${tag}: la traducción se ve antes de tiempo`);
  await shot("texto");
  await fits("texto");
  await orphans("texto");
  // Tocar: la misma palabra dos veces cuenta una; un signo no se toca.
  const [a, b] = level === 1 ? ["商店", "饺子"] : level === 2 ? ["地铁", "找不到"] : ["邻居", "奇怪"];
  await word(a).click();
  await word(a).click();
  await word(b).click();
  const line = t.lines.find((l) => l.pieces.includes(b));
  check((await page.locator("[role=status]").first().innerText()).includes(line.glosses[line.pieces.indexOf(b)]), `${tag}: no sale el significado de ${b}`);
  check((await word(b).getAttribute("aria-pressed")) === "true" && (await page.locator("main button[aria-pressed=true]").count()) === 1, `${tag}: la palabra tocada no queda marcada`);
  await page.waitForTimeout(300); // la transición del color
  await shot("palabra");
  // Pinyin arriba de cada palabra; el toque sigue igual. En HSK 1 no se prende: la ayuda contada no debe mencionarlo.
  const words = t.lines.flatMap((l) => l.glosses).filter(Boolean).length;
  check((await page.locator("article button [lang='zh-Latn']").count()) === 0, `${tag}: el pinyin sale sin pedirlo`);
  if (level > 1) {
    await page.getByRole("button", { name: "Mostrar pinyin" }).click();
    check((await page.locator("article button [lang='zh-Latn']").count()) === words, `${tag}: falta pinyin en alguna palabra`);
    await page.waitForTimeout(300);
    await shot("pinyin");
    await fits("pinyin");
    await orphans("pinyin");
    await page.getByRole("button", { name: "Escuchar la oración" }).first().click();
    await page.getByRole("button", { name: "Detener" }).waitFor();
    await page.waitForResponse((res) => res.url().endsWith(".mp3"), { timeout: 5000 }).catch(() => {});
    check(mp3.length > 0, `${tag}: la oración no pidió su audio`);
    await page.getByRole("button", { name: "Detener" }).waitFor({ state: "detached", timeout: 15_000 });
  }
  await page.getByRole("button", { name: "Ir a las preguntas" }).click();
  if (level > 1) {
    await page.getByRole("button", { name: "Ocultar pinyin" }).waitFor();
    await page.waitForTimeout(300);
    await shot("pregunta-pinyin");
    await fits("pregunta con pinyin");
    // Con pinyin, todas las palabras de un renglón se apoyan a la misma altura, también las que van entre comillas.
    const bottoms = await page.locator("main h2 button").evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().bottom)));
    check(bottoms.every((y) => Math.abs(y - bottoms[0]) <= 1 || Math.abs(y - bottoms[0]) > 20), `${tag}: la pregunta con pinyin queda despareja (${bottoms})`);
    check((await page.locator("main h2 [lang='zh-Latn']").count()) > 0, `${tag}: la pregunta no muestra pinyin`);
    await page.getByRole("button", { name: "Ocultar pinyin" }).click();
  }

  for (const [i, q] of t.questions.entries()) {
    const zh = typeof q.question !== "string";
    const heading = page.locator("main h2");
    await heading.waitFor();
    check((await heading.innerText()).replace(/\s/g, "") === say(q.question).replace(/\s/g, ""), `${tag} ${i + 1}: la pregunta no es la que toca`);
    // La pregunta en chino se toca como el texto.
    if (zh && i === 1) {
      const k = q.question.glosses.findIndex(Boolean);
      await heading.locator("button").first().click();
      check((await page.locator("[role=status]").first().innerText()).includes(q.question.glosses[k]), `${tag}: tocar la pregunta no da el significado`);
    }
    if (zh && i === 0) {
      await page.getByRole("button", { name: "Traducir la pregunta" }).click();
      await page.getByText(q.question.es).waitFor();
    }
    if (i === 0) await shot("pregunta");
    // Se falla la segunda; las otras se aciertan.
    const pick = i === 1 ? (q.answer + 1) % 3 : q.answer;
    const options = page.locator("main ul button");
    const last = await options.last().boundingBox();
    // Sin desplazar nada, la última opción cabe (con la pregunta traducida ocupa más).
    if (!(zh && i === 0)) check(last.y + last.height <= height, `${tag} ${i + 1}: la última opción termina en ${Math.round(last.y + last.height)} de ${height}`);
    else console.log(`  ${tag}: traducida, termina en ${Math.round(last.y + last.height)} de ${height}`);
    await options.nth(pick).click();
    await page.getByText(i === 1 ? "No era esa" : "¡Bien!", { exact: true }).waitFor();
    const marks = page.locator("[data-answer]");
    check((await marks.count()) === q.evidence.length, `${tag} ${i + 1}: líneas con respuesta`);
    const green = (await page.locator("[data-mark]").allInnerTexts()).join("");
    check(green === q.evidence.map((e) => e.text).join(""), `${tag} ${i + 1}: se resalta «${green}»`);
    const seen = await marks.first().evaluate((el) => { const box = el.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect(); return r.top >= box.top - 1 && r.top < box.bottom - 20; });
    check(seen, `${tag} ${i + 1}: la línea de la respuesta queda fuera del recuadro`);
    if (i === 1) check((await page.locator("[role=status]").last().innerText()).includes(`Era: ${say(q.options[q.answer])}`), `${tag}: al fallar no dice cuál era`);
    await page.waitForTimeout(300); // la transición de las opciones
    if (i < 2) await shot(i === 1 ? "fallo" : "acierto");
    await fits(`pregunta ${i + 1}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Texto terminado!" }).waitFor();
  const end = await page.locator("main").first().innerText();
  check(end.includes("2 de 3 preguntas bien"), `${tag}: cuenta de aciertos`);
  check(end.includes(["Miraste 2 palabras.", "Leíste con pinyin, miraste 3 palabras, escuchaste 1 oración y tradujiste 1 pregunta.", "Leíste con pinyin, miraste 3 palabras, escuchaste 1 oración y tradujiste 1 pregunta."][level - 1]), `${tag}: ayuda contada`);
  for (const l of t.lines) check(end.includes(l.es), `${tag}: falta la traducción al final`);
  await shot("final", { fullPage: true });
  await fits("final");
  // «Escuchar todo» pasa sola de una oración a la siguiente y se puede cortar.
  await page.getByRole("button", { name: "Escuchar todo" }).click();
  const now = page.locator("[aria-current=true] p[lang='zh-Hans']");
  await now.filter({ hasText: t.lines[1].pieces.join("") }).waitFor({ timeout: 15_000 });
  await shot("escuchar-todo");
  await page.getByRole("button", { name: "Detener" }).click();
  await page.waitForTimeout(400);
  check((await now.count()) === 0, `${tag}: sigue sonando después de detener`);
  const failedAudio = mp3.filter(([status]) => status >= 400);
  check(!failedAudio.length, `${tag}: audio que no existe ${failedAudio[0]?.[1]}`);
  await page.getByRole("button", { name: "Leerlo otra vez" }).click();
  await page.getByRole("heading", { name: "Lee el texto" }).waitFor();
  if (level < 3) {
    for (let i = 0; i <= 3; i++) {
      if (i === 0) await page.getByRole("button", { name: "Ir a las preguntas" }).click();
      else { await page.locator("main ul button").nth(t.questions[i - 1].answer).click(); await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click(); }
    }
    check((await page.locator("main").first().innerText()).includes("Leíste sin ayuda."), `${tag}: al repetir no empieza de cero`);
    await page.getByRole("link", { name: `Leer el de HSK ${level + 1}` }).click();
    await page.getByRole("heading", { name: texts.find((x) => x.level === level + 1).title }).waitFor();
  }
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "· audios", mp3.length, "· errores", errors.length);
  await ctx.close();
}
const RUNS = [[1, 390, 844, "light"], [2, 390, 844, "dark"], [3, 360, 740, "light"], [3, 390, 664, "dark"], [3, 1366, 768, "light"]];
await Promise.all(RUNS.map((r) => run(...r).catch((e) => check(false, `${r.join(" ")}: ${e.message.slice(0, 400)}`))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
