// «¿Ya las sabes?» en la clase, contra la base de DESARROLLO y con un alumno temporal que se borra: responder,
// salir a mitad y seguir, corregir una con suerte, y qué queda guardado.
// Uso: node --env-file=.env.dev.local tests/scripts/ya-las-sabes.mjs [puerto=3075] [light|dark] [ancho=390] [mitad|todas|ninguna|atraso]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}/es`;
const theme = process.argv[3] ?? "light";
const width = Number(process.argv[4] ?? 390);
const mode = process.argv[5] ?? "mitad";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };

const levels = must(await db.from("word_levels").select("sense_id, level, words(hanzi), senses(meaning_es)").eq("standard", "hsk-3.0").lte("level", 2));
const info = new Map(levels.map((r) => [r.sense_id, { level: r.level, hanzi: r.words.hanzi, meaning: r.senses.meaning_es }]));
const email = `sabidas-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 2 }).select("student_id"));
  if (mode !== "todas") {
    const some = levels.filter((r) => r.level === 1).slice(0, 60);
    must(await db.from("student_word_state").insert(some.map((r, i) => ({ student_id: student, sense_id: r.sense_id, skill: "recognize", stage: i % 5 ? "seen" : "fragile", due_at: new Date(Date.now() + (i < (mode === "atraso" ? 50 : 12) ? -(i + 1) : 4) * 86_400_000).toISOString(), updated_at: new Date(Date.now() - 2 * 86_400_000).toISOString() }))).select("sense_id"));
  }
  const context = await browser.newContext({ viewport: { width, height: width > 700 ? 900 : 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: theme });
  page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => { await page.waitForTimeout(300); await page.screenshot({ path: path.join(dir, `comprobar-${name}-${width}${theme === "dark" ? "-oscuro" : ""}.png`) }); };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const heading = (name) => page.getByRole("heading", { name });
  const fits = async (where) => check(`${where}: nada se sale de la pantalla`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const stored = async () => must(await db.from("student_classes").select("*").eq("student_id", student).order("created_at", { ascending: false }).limit(1).single());

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(base);
  const card = page.locator("section[aria-labelledby=today-title]");
  await card.getByText("15 min", { exact: true }).click();
  await page.getByRole("button", { name: /^Ver los/ }).click();
  const text = await card.innerText();
  if (mode === "atraso") check("con mucho atraso no pregunta", !text.includes("¿Ya las sabes?") && !text.includes("Palabras nuevas"), text);
  else {
    check("Inicio dice que primero pregunta", text.includes("Primero dime cuáles de estas 12 ya sabes") && text.includes("¿Ya las sabes?"), text);
    await fits("Inicio");
    if (mode === "mitad") {
      await shot("inicio");
      for (const locale of ["en", "zh"]) {
        await page.goto(base.replace(/es$/, locale));
        const other = await page.locator("section[aria-labelledby=today-title]");
        await other.getByRole("button", { expanded: false }).last().click();
        check(`en ${locale} el bloque sale traducido`, (await other.innerText()).includes(locale === "en" ? "Do you know these?" : "这些认识吗"));
      }
      await page.goto(base);
      await card.getByText("15 min", { exact: true }).click();
    }
    await page.getByRole("button", { name: "Empezar la clase" }).click();
    await page.waitForURL(/\/estudiante\/clase$/);
    const cls = await stored();
    const at = cls.plan.blocks.findIndex((b) => b.kind === "comprobar");
    const asked = cls.plan.blocks[at].senses;
    check("3 de las 12 son del nivel que se salta", asked.length === 12 && asked.filter((id) => info.get(id)?.level === 1).length === 3, asked.length);
    // El repaso no es lo que se prueba aquí: se da por hecho.
    if (at > 0) {
      must(await db.from("student_classes").update({ block: at }).eq("id", cls.id).select("id"));
      await page.goto(`${base}/estudiante/clase`);
    }
    await heading("¿Ya las sabes?").waitFor();
    await btn("Empezar").waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll("main button")].some((b) => b.textContent === "Empezar" && !b.disabled));
    await shot("portada");
    await btn("Empezar").click();
    const title = page.locator(".cua-q h1");
    await title.waitFor();
    await fits("pregunta");
    await shot("pregunta");
    const byHanzi = new Map(asked.map((id) => [info.get(id).hanzi, id]));
    const known = [];
    const missed = [];
    const answerOne = async (n) => {
      const hanzi = (await title.locator("[lang]").textContent()).trim();
      const id = byHanzi.get(hanzi);
      const { meaning } = info.get(id);
      const right = mode === "todas" || (mode === "mitad" && n % 2 === 0);
      await page.waitForTimeout(280);
      if (right) {
        const first = meaning.split(/[;；]/)[0].trim().replace(/ \(.+\)$/, "");
        const option = page.locator(".cua-opt").filter({ has: page.locator(".cua-main", { hasText: new RegExp(`^${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) });
        check(`${hanzi}: hay una sola opción correcta`, (await option.count()) === 1, { meaning, options: await page.locator(".cua-opt").allInnerTexts() });
        await option.first().click();
        known.push(id);
      } else {
        await btn("No la sé").click();
        missed.push(id);
      }
      await page.waitForFunction((h) => document.querySelector(".cua-q h1 [lang]")?.textContent.trim() !== h, hanzi);
    };
    for (let n = 0; n < 4; n++) await answerOne(n);
    check("dice el avance", (await page.getByRole("progressbar", { name: "Palabras respondidas" }).getAttribute("aria-valuenow")) === "4");
    check("no guarda nada hasta el final", must(await db.from("student_answers").select("id").eq("student_id", student)).length === 0);
    // Salir a mitad y volver: sigue en la quinta.
    await btn("Salir").click();
    await page.waitForURL((u) => /\/es\/?$/.test(u.pathname));
    await page.getByRole("link", { name: "Seguir la clase" }).click();
    await heading("¿Ya las sabes?").waitFor();
    await btn("Empezar").click();
    await title.waitFor();
    check("al volver sigue donde iba", (await page.getByRole("progressbar", { name: "Palabras respondidas" }).getAttribute("aria-valuenow")) === "4");
    await page.waitForTimeout(400);
    await page.locator(".cua-opt").first().dblclick();
    await page.waitForTimeout(400);
    check("un doble toque no responde dos", (await page.getByRole("progressbar", { name: "Palabras respondidas" }).getAttribute("aria-valuenow")) === "5");
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("renshi:ya-las-sabes")); s.answers.pop(); localStorage.setItem("renshi:ya-las-sabes", JSON.stringify(s)); });
    await page.reload();
    await btn("Empezar").click();
    await title.waitFor();
    for (let n = 4; n < 12; n++) await answerOne(n);

    await heading(mode === "ninguna" ? "Todas son nuevas para ti" : `Ya sabías ${known.length} de 12`).waitFor();
    if (mode === "todas") check("si las sabe todas, lo dice", await page.getByText("Hoy no hay palabras nuevas. Seguimos con las que ya viste.").isVisible());
    else check("enseña cinco y dice cuántas quedan", await page.getByText(`Las otras ${missed.length - 5} quedan para la próxima clase.`).isVisible() || missed.length === 6);
    await fits("resultado");
    await shot(`resultado-${mode}`);
    if (mode === "mitad") {
      await page.screenshot({ path: path.join(dir, `comprobar-resultado-completo-${width}${theme === "dark" ? "-oscuro" : ""}.png`), fullPage: true });
      const lucky = known.pop();
      await page.getByRole("button", { name: new RegExp(`^${info.get(lucky).hanzi}`) }).click();
      missed.push(lucky);
      check("la que acertó de suerte pasa a las nuevas", await heading(`Ya sabías ${known.length} de 12`).waitFor().then(() => true, () => false));
      await context.setOffline(true);
      await btn("Seguir con la clase").click();
      check("sin red lo dice y no pierde nada", await page.getByText(/^No pude guardarlo/).waitFor().then(() => true, () => false));
      await context.setOffline(false);
    }
    await btn("Seguir con la clase").click();
    await btn("Seguir con la clase").waitFor({ state: "detached" });
    for (let k = 0; k < 40 && (await stored()).block === at; k++) await page.waitForTimeout(250);
    const now = await stored();
    check("el plan trae las nuevas, y son de las que no supo", now.plan.newSenses.length === Math.min(5, missed.length) && now.plan.newSenses.every((id) => missed.includes(id)), now.plan.newSenses.length);
    check("la clase avanzó un bloque", now.block === at + 1, now.block);
    console.log(`   ${now.plan.blocks.map((b) => `${b.kind} ${b.size}`).join(" · ")}`);
    const answers = must(await db.from("student_answers").select("sense_id, hit, error_kind, exercise").eq("student_id", student).eq("exercise", "comprobar"));
    check("guarda las 12 respuestas, una por palabra", answers.length === 12 && new Set(answers.map((r) => r.sense_id)).size === 12 && answers.filter((r) => r.hit).length === known.length, answers.length);
    const states = known.length ? must(await db.from("student_word_state").select("sense_id, stage, last_outcome, due_at").eq("student_id", student).in("sense_id", known)) : [];
    const days = states.map((s) => (Date.parse(s.due_at) - Date.now()) / 86_400_000);
    check("las sabidas vuelven entre 24 y 36 días", states.length === known.length && states.every((s) => s.stage === "mastered" && s.last_outcome === "known") && days.every((n) => n > 23.9 && n < 36.1), days);
    check("quedan marcadas «Ya la sé»", must(await db.from("student_known_flags").select("sense_id").eq("student_id", student)).length === known.length);
    check("no cuentan como palabras aprendidas hoy", must(await db.from("student_events").select("id").eq("student_id", student)).length === 0);
    if (mode !== "todas") {
      const words = page.getByRole("button", { name: "Empezar", exact: true });
      await words.click();
      await page.waitForFunction(() => !document.querySelector("main [aria-label='Avance de la clase']"));
      const first = info.get(now.plan.newSenses[0]).hanzi;
      check("la primera nueva es la primera del plan", (await page.locator("main").first().innerText()).replace(/\s/g, "").includes(first), first);
      await shot("nuevas");
      // Dentro de dos clases: las que quedaron pendientes van antes de volver a preguntar.
      must(await db.from("student_classes").update({ finished_at: new Date().toISOString() }).eq("id", cls.id).select("id"));
      await page.goto(base);
      await btn("Hacer otra clase").click();
      await card.getByText("15 min", { exact: true }).click();
      await page.getByRole("button", { name: /^Ver los/ }).click();
      const again = await card.innerText();
      check("la clase siguiente no vuelve a preguntar mientras haya pendientes de sobra", !again.includes("¿Ya las sabes?"), again);
    }
    await page.goto(`${base}/estudiante?repaso=errores`).catch(() => {});
    const body = await page.locator("main").first().innerText().catch(() => "");
    check("no saberlas no sale en «Mis errores»", !missed.some((id) => body.includes(info.get(id).hanzi)), page.url());
  }
} catch (e) {
  mkdirSync(path.join(main, "test-results"), { recursive: true });
  await page?.screenshot({ path: path.join(main, "test-results", `ya-las-sabes-${mode}.png`) }).catch(() => {});
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
