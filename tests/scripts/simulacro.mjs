// Simulacro de HSK 3 en /lab/simulacro (35 preguntas de contenido/simulacro/piloto.json): todo bien, todo vacío con el
// reloj agotado, fallos mezclados con un cierre a mitad de la lectura, y un audio de verdad.
//   node tests/scripts/simulacro.mjs [puerto] [carpeta]                  → sin sesión; el audio se simula salvo en un caso
//   node --env-file=.env.dev.local tests/scripts/simulacro.mjs [puerto] [carpeta] --ia
//     → contra la base de DESARROLLO y DeepSeek real (dos frases), con un alumno temporal que se borra
// Adaptado de tests/scripts/simulacro-hsk3.mjs (rama simulacro-hsk3).
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const [port = "3094", out = "."] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const withAi = process.argv.includes("--ia");
const base = `http://localhost:${port}/es`;
const { items } = JSON.parse(readFileSync("contenido/simulacro/piloto.json", "utf8"));
const zh = (p) => p.pieces.join("");
// La escucha, como la arma listeningOf: número, opciones, respuesta y por qué.
const heard = items.flatMap((it) => it.type === "escena" ? it.questions.map((q, i) => ({ n: it.from + i, options: it.options.length, answer: q.answer, why: q.why }))
  : it.type === "dialogo" || it.type === "texto-oido" ? [{ n: it.from, options: it.options.length, answer: it.answer, why: it.why }] : []);
const reading = items.filter((it) => it.part === "lectura");
const chars = items.filter((it) => it.type === "caracter").flatMap((it) => it.questions.map((q, i) => ({ n: it.from + i, ...q })));
const sentences = items.filter((it) => it.type === "frase").flatMap((it) => it.questions.map((q, i) => ({ n: it.from + i, ...q })));
const TOTAL = 33;
const TITLE = "Simulacro de HSK 3";
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

/** `pick(n, correcta)` dice qué se marca; null la deja en blanco. `write(n, correcto)`, qué carácter se teclea. */
async function run({ tag, width, height, scheme, pick, write = (_, c) => c, frases = [], timeouts = false, reload = false, expect, before }) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((s) => {
    localStorage.setItem("theme", s);
    window.plays = [];
    HTMLMediaElement.prototype.play = function () {
      window.plays.push([this.src, this.playbackRate]);
      setTimeout(() => this.onended?.(new Event("ended")), 40);
      return Promise.resolve();
    };
    // Donde no están los mp3 suena la voz del navegador, que aquí no existe.
    speechSynthesis.speak = (u) => { window.plays.push([u.text, u.rate]); setTimeout(() => u.onend?.(new Event("end")), 40); };
  }, scheme);
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && !m.location().url.includes("/_vercel/") && errors.push(m.text().slice(0, 200)));
  await before?.(page);
  await page.clock.install();
  await page.goto(`${base}/lab/simulacro`);
  const shot = (name, opts) => page.screenshot({ path: `${out}/simulacro-${tag}-${name}.png`, ...opts });
  const fits = async (where) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${where}: desborda`);
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.getByRole("heading", { name: TITLE }).waitFor();
  await page.waitForFunction(() => localStorage.getItem("renshi:audios-voz:v3"));
  await shot("inicio"); await fits("inicio");
  await button("Empezar con el sonido puesto").click();
  const options = page.locator("main ul button");
  for (const [k, q] of heard.entries()) {
    await page.getByText(`${k + 1} / ${heard.length}`, { exact: true }).waitFor();
    check((await options.count()) === q.options, `${tag} ${q.n}: opciones`);
    check(!(await page.locator("main").innerText()).includes(q.why), `${tag} ${q.n}: se ve la respuesta`);
    if (k === 0) { await page.clock.runFor(1300); await shot("escucha-escena"); await fits("escucha"); }
    await page.clock.runFor(k === 0 ? 3000 : 5000);
    await page.getByRole("heading", { name: new RegExp(`^${q.n} · Marca tu respuesta$`) }).waitFor().catch(async (e) => { await shot(`fallo-${q.n}`); console.log(tag, q.n, await page.locator("main").innerText()); throw e; });
    const plays = await page.evaluate(() => window.plays.splice(0));
    check(plays.length === 2 && plays[0][0] === plays[1][0] && plays[0][1] === 1, `${tag} ${q.n}: sonó ${JSON.stringify(plays)}`);
    // La voz del navegador no lee las marcas de voz.
    check(plays.every(([t]) => !/[女男问]：/u.test(t)), `${tag} ${q.n}: se leen las marcas ${plays[0]?.[0]}`);
    const i = pick(q.n, q.answer);
    if (i !== null) await options.nth(i).click();
    if (k === 6) { await shot("escucha-dialogo"); await fits("dialogo"); }
    // Los 12 s para marcar y un respiro: más, y el desfase se acumula hasta saltarse una pregunta.
    if (timeouts) await page.clock.runFor(12_300);
    else await button(k + 1 === heard.length ? "Terminar la escucha" : "Siguiente").click();
  }
  await button("Empezar lectura").click();
  await page.getByRole("heading", { name: "Elige la respuesta de cada frase" }).waitFor();
  await shot("lectura-replicas"); await fits("replicas");
  if (timeouts) {
    await page.clock.runFor(14.5 * 60_000); await shot("poco-tiempo");
    check(await button("Siguiente").isVisible(), `${tag}: la lectura terminó antes`);
    await page.clock.runFor(31_000);
  } else {
    for (const [p, it] of reading.entries()) {
      for (const [k, q] of it.questions.entries()) {
        const i = pick(it.from + k, q.answer);
        if (i !== null) await page.getByRole("region", { name: `Pregunta ${it.from + k}` }).getByRole("button").nth(i).click();
      }
      if (it.id === "p-banco-1") { await shot("lectura-banco", { fullPage: true }); await fits("banco"); }
      if (it.id === "p-29") { await shot("lectura-texto", { fullPage: true }); await fits("texto"); }
      if (it.id === "p-banco-2") { // Ir y volver no pierde lo marcado.
        const marked = (await page.locator("main [aria-pressed=true]").count());
        await button("Anterior").click(); await button("Siguiente").click();
        check((await page.locator("main [aria-pressed=true]").count()) === marked, `${tag}: al volver se pierde lo marcado`);
      }
      if (reload && it.id === "p-26") { // Se cierra a mitad: al volver ofrece seguir, con lo marcado y el reloj corriendo.
        const left = await page.getByRole("timer").innerText();
        await page.clock.runFor(60_000);
        await page.reload();
        await button("Seguir donde quedé").click();
        await page.getByRole("heading", { name: "Elige la respuesta de cada frase" }).waitFor();
        const now = await page.getByRole("timer").innerText();
        check(now !== left && now.startsWith(String(Number(left.split(":")[0]) - 1)), `${tag}: el reloj al seguir ${left} → ${now}`);
        const q16 = reading[0].questions[0];
        const expected = pick(16, q16.answer);
        check((await page.getByRole("region", { name: "Pregunta 16" }).locator("[aria-pressed=true]").count()) === (expected === null ? 0 : 1), `${tag}: al seguir se perdió lo marcado`);
        await shot("seguir");
        for (let s = 0; s < p; s++) await button("Siguiente").click();
      }
      await button(p + 1 === reading.length ? "Terminar lectura" : "Siguiente").click();
    }
  }
  await button("Empezar escritura").click();
  await page.getByRole("heading", { name: "Escribe el carácter que falta" }).waitFor();
  if (timeouts) await page.clock.runFor(10 * 60_000 + 1000);
  else {
    for (const q of chars) { const t = write(q.n, q.answerText); if (t) await page.getByRole("region", { name: `Pregunta ${q.n}` }).getByRole("textbox").fill(t); }
    await shot("escritura-caracter"); await fits("caracter");
    await button("Siguiente").click();
    for (const [k, s] of sentences.entries()) {
      await page.getByText(s.scene).waitFor();
      if (frases[k]) await page.getByLabel("Tu frase, en caracteres").fill(frases[k]);
      if (k === 0) { await shot("escritura-frase"); await fits("frase"); }
      await button(k + 1 === sentences.length ? "Terminar escritura" : "Siguiente").click();
    }
  }
  await page.getByRole("heading", { name: expect.title }).waitFor();
  const text = await page.locator("main").first().innerText();
  check(text.includes(`${expect.right} de ${TOTAL} correctas`), `${tag}: total (${text.match(/\d+ de \d+ correctas/)?.[0]})`);
  if (expect.ai) {
    await page.getByText("Revisando tu frase…").first().waitFor({ state: "detached", timeout: 40_000 });
    const after = await page.locator("main").first().innerText();
    for (const t of expect.ai) check(after.includes(t), `${tag}: falta «${t}»`);
    console.log("  ", (await page.locator("main article").allInnerTexts()).join("\n   ").replace(/\n+/g, " / "));
  }
  for (const t of expect.says ?? []) check(text.includes(t), `${tag}: falta «${t}»`);
  check((await page.locator("main details[open]").count()) === TOTAL - expect.right, `${tag}: se abren las falladas`);
  await shot("final"); await shot("final-entera", { fullPage: true }); await fits("final");
  // Al volver, el resultado sigue ahí.
  await page.reload();
  await button("Ver mi resultado").click();
  await page.getByRole("heading", { name: expect.title }).waitFor();
  await button("Hacerlo otra vez").click();
  await page.getByRole("heading", { name: TITLE }).waitFor();
  check(await button("Empezar con el sonido puesto").isVisible(), `${tag}: no se borró lo guardado`);
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "· errores", errors.length);
  await ctx.close();
}

/** El primer audio, de verdad: mp3 si ya está en la base de audios; si no, la voz del navegador (en Chromium sin voces termina igual). */
async function realAudio() {
  const page = await browser.newPage();
  const mp3 = [];
  page.on("response", (r) => r.url().endsWith(".mp3") && mp3.push(r.status()));
  await page.goto(`${base}/lab/simulacro`);
  await page.waitForFunction(() => localStorage.getItem("renshi:audios-voz:v3"));
  await page.getByRole("button", { name: "Empezar con el sonido puesto" }).click();
  const start = Date.now();
  const ok = await page.getByRole("heading", { name: /Marca tu respuesta/ }).waitFor({ timeout: 45_000 }).then(() => true, () => false);
  console.log(`audio real · ${mp3.length} mp3 (${mp3.join(",") || "ninguno: falta generarlos"}) · ${ok ? `${((Date.now() - start) / 1000).toFixed(1)} s` : "no terminó"}`);
  await page.close();
}

const right = (_, answer) => answer;
const WRONG = [2, 5, 9, 13, 17, 20, 24, 28];
const mixed = (n, answer) => (n === 7 ? null : WRONG.includes(n) ? (answer + 1) % 3 : answer);
let cases;
if (withAi) {
  const { createClient } = await import("@supabase/supabase-js");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !process.env.PRODUCTION_URL || url === process.env.PRODUCTION_URL) throw new Error("Esto escribe: solo con la base de desarrollo (y PRODUCTION_URL para compararla).");
  const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const email = `simulacro-${Date.now()}@example.com`;
  const password = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
  if (error) throw error;
  const before = async (page) => {
    await page.goto(`${base}/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  };
  cases = [run({ tag: "ia-390", width: 390, height: 844, scheme: "light", pick: right, before, frases: [zh(sentences[0].model), `${zh(sentences[1].word)}了我昨天去。`], expect: { title: "Por encima del 60 %", right: TOTAL, ai: ["Está bien", "Mejor así"] } })
    .finally(async () => { const { error: gone } = await db.auth.admin.deleteUser(data.user.id); check(!gone, `no se borró el alumno temporal: ${gone?.message}`); })];
} else {
  cases = [
    process.env.CASO && process.env.CASO !== "390" ? null : run({ tag: "390", width: 390, height: 844, scheme: "light", pick: right, frases: [zh(sentences[0].model), "我没去。"], expect: { title: "Por encima del 60 %", right: TOTAL, says: ["Entra con tu cuenta", `Tu frase no lleva ${zh(sentences[1].word)}`] } }),
    process.env.CASO && process.env.CASO !== "360" ? null : run({ tag: "360-oscuro", width: 360, height: 740, scheme: "dark", pick: () => null, timeouts: true, expect: { title: "Todavía lejos del 60 %", right: 0, says: ["No escribiste esta frase", "La dejaste sin responder", "Para practicarla"] } }),
    // 8 mal, una en blanco, un carácter mal y otro en blanco: 22 de 33.
    process.env.CASO && process.env.CASO !== "1366" ? null : run({ tag: "1366", width: 1366, height: 768, scheme: "light", pick: mixed, write: (n, c) => (n === 32 ? "了" : n === 33 ? "" : c), reload: true, frases: ["hola"], expect: { title: "Cerca del 60 %", right: 22, says: ["Solo se revisan frases escritas en caracteres", "Marcaste"] } }),
    process.env.CASO ? null : realAudio(),
  ];
}
await Promise.all(cases.filter(Boolean).map((c) => c.catch((e) => check(false, e.message.slice(0, 500)))));
await browser.close();
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
