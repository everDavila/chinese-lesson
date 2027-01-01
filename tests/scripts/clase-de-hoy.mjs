// «Clase de hoy» (/lab/clase) contra la base de DESARROLLO, con un alumno temporal que se borra: una clase de 30
// entera (con salida y vuelta a mitad), lo que queda guardado, la segunda clase del día y los permisos reales.
// Uso: node --env-file=.env.dev.local tests/scripts/clase-de-hoy.mjs [puerto=3065] [minutos=30] [tandas vistas=7] [light|dark]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3065"}/es`;
const minutes = Number(process.argv[3] ?? 30);
const before = Number(process.argv[4] ?? 7);
const theme = process.argv[5] ?? "light";
const suffix = `${minutes === 30 ? "" : `${minutes}-`}390${theme === "dark" ? "-oscuro" : ""}`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras);
const today = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas[Number(process.argv[4] ?? 7)];
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const hanziOf = new Map(levels.map((r) => [r.sense_id, r.words.hanzi]));

const email = `clase-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
let page;
try {
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: theme })).newPage();
  page.setDefaultTimeout(25_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); await page.screenshot({ path: path.join(dir, `clase-${name.replace(/390$/, suffix)}.png`) }); };
  const title = () => page.locator("main h1").filter({ visible: true }).first().innerText();

  // Siete tandas vistas, 12 vencidas (la clase de 30 admite 20) y el resto para dentro de unos días.
  const known = batches.slice(0, before).flat();
  const { error: se } = !known.length ? {} : await db.from("student_word_state").insert(known.map((h, i) => ({ student_id: student, sense_id: senseOf.get(h), skill: "recognize", stage: i % 5 ? "seen" : "fragile", due_at: new Date(Date.now() + (i < 12 ? -(i + 1) : 4) * 86_400_000).toISOString(), updated_at: new Date(Date.now() - 2 * 86_400_000).toISOString() })));
  if (se) throw se;

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await page.goto(`${base}/lab/clase`);
  await page.getByRole("heading", { name: "¿Por dónde empezamos?" }).waitFor();
  await shot("nivel-390");
  await page.getByRole("button", { name: /^HSK 1/ }).click();
  await page.getByRole("heading", { name: "Tu clase de hoy" }).waitFor();
  await page.getByText(`${minutes} min`, { exact: true }).click();
  await page.waitForTimeout(400);
  await shot("portada-390");
  check("dice qué tanda toca", (await page.locator("main").innerText()).includes(today.titulo), await page.locator("main").innerText());
  await page.getByRole("button", { name: "Empezar la clase" }).click();

  const stored = async () => (await db.from("student_classes").select("*").eq("student_id", student).order("created_at", { ascending: false }).limit(1).single()).data;
  await page.getByRole("button", { name: "Empezar", exact: true }).waitFor();
  const plan = (await stored()).plan;
  console.log(`   ${plan.note}\n   ${plan.blocks.map((b) => `${b.kind} ${b.size}`).join(" · ")}`);
  check("las nuevas son las de la tanda que toca", plan.newSenses.map((id) => hanziOf.get(id)).join() === today.palabras.slice(0, minutes === 15 ? 5 : 10).join(), plan.newSenses.map((id) => hanziOf.get(id)));
  for (const b of plan.blocks) if (b.tasks) console.log(`   tu frase: ${b.tasks.map((t) => t.map((w) => w.hanzi).join(" + ")).join(" | ")}`);

  const visible = async (l) => (await l.count()) > 0 && (await l.first().isVisible()) && (await l.first().isEnabled());
  const btn = (name, exact = true) => page.getByRole("button", { name, exact });
  // Un paso de cualquier ejercicio: responde lo que haya (la primera opción: a veces falla, a propósito) o sigue.
  const step = async () => {
    for (const l of [btn("Siguiente"), btn("Terminar"), btn(/^Siguiente palabra/, false), btn("Comprobar"), btn("Saltar"), btn("Ver ficha completa"), btn(/^Bien/, false)]) if (await visible(l)) return l.first().click();
    const field = page.locator("main input[type=text]:not([readonly]), main input:not([type]):not([readonly])");
    if ((await visible(field)) && !(await field.first().inputValue())) return field.first().fill("a");
    if (await visible(btn("No sé"))) return btn("No sé").click();
    const option = page.locator("main ul button[aria-pressed=false]:enabled");
    if (await visible(option)) return option.first().click();
    const tile = page.locator("main button[aria-label^='Poner']:enabled, main [aria-label^='Palabras'] button:enabled:not([aria-disabled]), main [aria-label^='Piezas'] button:enabled");
    if (await visible(tile)) return tile.first().click();
    // «Teclear»: los caracteres que ofrece para una sílaba.
    const char = page.locator("main button[lang=zh-Hans]:enabled");
    if (await visible(char)) return char.first().click();
    await page.waitForTimeout(80);
  };
  const seen = [];
  let structure = false;
  const between = page.locator("main [role=progressbar][aria-label='Avance de la clase']");
  for (let i = 0; i < plan.blocks.length; i++) {
    const { kind } = plan.blocks[i];
    await page.waitForFunction((n) => document.querySelector("[aria-label='Avance de la clase']")?.getAttribute("aria-valuenow") === String(n), i);
    const go = page.getByRole("button", { name: /^(Empezar|Seguir con la clase|Terminar la clase)$/ });
    await go.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll("main button")].some((b) => /^(Empezar|Seguir con la clase|Terminar la clase)$/.test(b.textContent) && !b.disabled));
    seen.push(await title());
    if (kind === "escuchar" || kind === "fallos") await shot(`intro-${kind}-390`);
    const empty = (await go.innerText()) !== "Empezar";
    await go.click();
    if (empty) { console.log(`   ${kind}: sin material`); continue; }
    await between.waitFor({ state: "detached" });
    await page.waitForTimeout(300);
    if (["repaso", "nuevas", "gramatica", "frase", "escribir", "teclear", "frases"].includes(kind)) await shot(`bloque-${kind}-390`);
    if (kind === "escuchar") {
      // Salir a mitad y volver: se queda en este bloque.
      for (let k = 0; k < 4; k++) await step();
      await btn("Salir").click();
      await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Salir" }).click();
      await btn("Seguir la clase").waitFor();
      await shot("retomar-390");
      await page.reload();
      await btn("Seguir la clase").click();
      check("al recargar sigue en el mismo bloque", (await title()) === "Escuchar", await title());
      await btn("Empezar").click();
      await between.waitFor({ state: "detached" });
    }
    if (kind === "escribir") {
      // Se muestran y se siguen: al terminar la última, el bloque pasa solo, sin resultado en medio.
      const last = btn("Terminar");
      for (let done = false; !done; ) {
        await btn("No me sale").click();
        await btn("Seguir").click();
        done = (await last.or(btn("Siguiente")).innerText()) === "Terminar";
        await last.or(btn("Siguiente")).click();
      }
      continue;
    }
    const t0 = Date.now();
    let steps = 0;
    while (!(await between.count()) && !(await page.getByRole("heading", { name: "Clase terminada" }).count()) && !(await page.getByText("Cerrando la clase…").count())) {
      if (Date.now() - t0 > 60_000) { await shot(`atascado-${kind}`); throw new Error(`Atascado en ${kind}: ${(await page.locator("main").innerText()).slice(0, 300)}`); }
      // La gramática respondida: «Descompón» abre la estructura de la frase dentro de la clase.
      const open = page.getByRole("button", { name: "Descompón", exact: true });
      if (kind === "gramatica" && !structure && (await open.count())) {
        structure = true;
        await open.click();
        const body = page.getByRole("region", { name: "Descompón" });
        check("la gramática de la clase abre la estructura de la frase", await body.waitFor({ timeout: 4000 }).then(() => true, () => false));
        check("la estructura no se sale de la pantalla", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.waitForTimeout(300);
        await shot("estructura-390");
        await btn("Cerrar").click();
      }
      await step().catch(() => {});
      steps++;
    }
    console.log(`   ${kind}: ${steps} pasos, ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  // El recorrido responde mucho más rápido que una persona: deja una cola larga por enviar.
  const t1 = Date.now();
  await page.getByRole("heading", { name: "Clase terminada" }).waitFor({ timeout: 50_000 });
  console.log(`   el cierre tardó ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  await shot("cierre-390");
  console.log(`   ${(await page.locator("main").innerText()).split("\n").filter(Boolean).slice(0, 4).join(" / ")}`);
  const groups = await page.locator(".fin-sheet h2").allInnerTexts();
  check("el cierre es la hoja, con lo que hay que reforzar y lo que conoció", groups.length > 0 && groups.every((g) => /^(Para reforzar|Conociste) · \d+$/.test(g)) && /^\d+ de \d+ a la primera$/.test(await page.locator(".fin-score").innerText()), groups);
  check("en el cierre nada se corta", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.fin-text > *:not(.sr-only)')].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  await shot("cierre-1280");
  await page.setViewportSize({ width: 390, height: 844 });
  check("pasó por todos los bloques en orden", seen.length === plan.blocks.length, seen);

  const done = await stored();
  check("la clase quedó terminada y con tiempo", done.finished_at !== null && done.block === plan.blocks.length && done.active_ms > 0, done);
  const { data: answers } = await db.from("student_answers").select("exercise, class_id, hit, sense_id, item").eq("student_id", student);
  const per = Object.fromEntries([...new Set(answers.map((a) => a.exercise))].map((e) => [e, answers.filter((a) => a.exercise === e).length]));
  check("todas las respuestas llevan la clase", answers.length > 8 && answers.every((a) => a.class_id === done.id), per);
  console.log(`   respuestas: ${JSON.stringify(per)}`);
  const exercised = answers.filter((a) => a.exercise !== "elegir");
  const firsts = new Map(exercised.map((a) => [`${a.exercise}:${a.sense_id ?? a.item}`, a]));
  check("el cierre no cuenta «Lo que falló»", (await page.locator("main").innerText()).includes(` de ${firsts.size} a la primera`), firsts.size);
  const missed = new Set(answers.filter((a) => !a.hit && a.sense_id && !["elegir", "corregir"].includes(a.exercise)).map((a) => a.sense_id));
  const retried = answers.filter((a) => a.exercise === "elegir").map((a) => a.sense_id);
  check("«Lo que falló» pregunta solo lo fallado hoy", retried.length > 0 && retried.every((id) => missed.has(id)), { missed: missed.size, retried: retried.length });
  const { count } = await db.from("student_word_state").select("*", { count: "exact", head: true }).eq("student_id", student).eq("skill", "recognize").in("sense_id", plan.newSenses);
  check("las nuevas quedaron en el repaso", count === plan.newSenses.length, count);

  await page.reload();
  check("al recargar se ve el cierre", await page.getByRole("heading", { name: "Clase terminada" }).waitFor().then(() => true, () => false));
  await btn("Hacer otra clase").click();
  await page.getByRole("heading", { name: "Otra clase para hoy" }).waitFor();
  const text = await page.locator("main").innerText();
  check("la segunda clase ya no repite la tanda", minutes === 15 || !text.includes(today.titulo), text.slice(0, 200));
  await shot("otra-390");

  // Cambiar de nivel deja en la portada con las palabras del nivel nuevo, y se puede volver.
  await btn("Cambiar").click();
  await page.getByRole("button", { name: /^HSK 2/ }).click();
  check("al pasar a HSK 2 toca su primera tanda", await page.getByText(/Presentar a alguien/).waitFor().then(() => true, () => false));

  // Una clase que se quedó con un plan ilegible no deja al alumno sin clase.
  const { error: be } = await db.from("student_classes").insert({ student_id: student, minutes: 30, plan: { version: 99 } });
  check("se siembra una clase ilegible", !be, be);
  await page.reload();
  await btn("Hacer otra clase").or(btn("Empezar la clase")).first().click();
  if (await visible(btn("Empezar la clase"))) await btn("Empezar la clase").click();
  await btn("Empezar").waitFor();
  check("aun así puede empezar", (await stored()).plan.version === 1);
  // La página que se quedó abierta desde ayer.
  await btn("Salir").click();
  await page.clock.setFixedTime(new Date(Date.now() + 86_400_000));
  await btn("Empezar").click();
  check("la clase de ayer no se retoma", await btn("Empezar la clase").or(page.getByText("Preparando tu clase…")).first().waitFor().then(() => true, () => false));

  await page.goto(`${base}/estudiante?repaso=estas&palabras=${senseOf.get("读")}&ejercicio=escribir`);
  check("Escribir con una sola palabra abre directo la casilla", await page.getByRole("application", { name: /Casilla 1/ }).waitFor({ timeout: 8000 }).then(() => true, () => false));

  // Los permisos de verdad, con la sesión del alumno y la clave pública.
  const own = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  await own.auth.signInWithPassword({ email, password });
  const hack = await own.from("student_classes").update({ minutes: 60 }).eq("id", done.id);
  check("el alumno no puede cambiar la duración", hack.error?.code === "42501", hack.error);
  const past = await own.from("student_classes").insert({ day: "2020-01-01", minutes: 30, plan: {} });
  check("ni elegir el día", past.error?.code === "42501", past.error);
} catch (e) {
  const queue = await page.evaluate(() => new Promise((done) => {
    const open = indexedDB.open("renshi");
    open.onsuccess = () => { const all = open.result.transaction("outbox").objectStore("outbox").getAll(); all.onsuccess = () => done(all.result.map((j) => `${j.kind} ${j.tries ?? ""}`)); };
    open.onerror = () => done(null);
  })).catch(() => null);
  const screen = await page.locator("main").innerText().catch(() => "");
  const { data: row } = await db.from("student_classes").select("block, active_ms, finished_at").eq("student_id", student);
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), screen: screen.slice(0, 300), queue, row });
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
