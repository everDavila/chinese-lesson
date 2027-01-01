// «Tu clase de hoy» en Inicio, contra la base de DESARROLLO y con un alumno temporal que se borra: elegir nivel,
// empezar, salir a mitad, seguir, terminar, otra clase, la clase del laboratorio y sin red.
// Uso: node --env-file=.env.dev.local tests/scripts/clase-en-inicio.mjs [puerto=3070] [light|dark] [ancho=390] [antes]
// Va contra un build (next start con las variables de .env.dev.local): en desarrollo Next guarda en el servidor la
// foto privada de Inicio y, al terminar la clase, sale la vieja.
// Con «antes» solo captura la tarjeta anterior («Hoy te toca»), con los mismos datos.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3070"}/es`;
const theme = process.argv[3] ?? "light";
const width = Number(process.argv[4] ?? 390);
const old = process.argv[5] === "antes";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras);
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `inicio-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
let page;
try {
  const context = await browser.newContext({ viewport: { width, height: width > 700 ? 900 : 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: theme });
  page = await context.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); await page.waitForTimeout(400); await page.screenshot({ path: path.join(dir, `inicio-clase-${name}-${width}${theme === "dark" ? "-oscuro" : ""}.png`) }); };
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const heading = (name) => page.getByRole("heading", { name });
  const card = page.locator("section[aria-labelledby=today-title]");
  const settled = () => page.waitForFunction(() => document.querySelector("[data-recalc]")?.getAttribute("data-recalc") === "false");
  const fits = async (where) => check(`${where}: nada se sale de la pantalla`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const stored = async () => (await db.from("student_classes").select("*").eq("student_id", student).order("created_at", { ascending: false }).limit(1).single()).data;

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  if (!old) {
    await page.goto(base);
    await heading("¿Por dónde empezamos?").waitFor();
    check("al alumno nuevo se le ofrece elegir tema", await page.getByRole("link", { name: "Prefiero elegir un tema en Aprende" }).isVisible());
    await fits("nivel");
    await shot("nivel");
  }
  const { error: se } = await db.from("student_word_state").insert(batches.slice(0, 7).flat().map((h, i) => ({ student_id: student, sense_id: senseOf.get(h), skill: "recognize", stage: i % 5 ? "seen" : "fragile", due_at: new Date(Date.now() + (i < 12 ? -(i + 1) : 4) * 86_400_000).toISOString(), updated_at: new Date(Date.now() - 2 * 86_400_000).toISOString() })));
  if (se) throw se;
  if (old) {
    await page.goto(base);
    await card.waitFor();
    await shot("antes");
  } else {
    await page.getByRole("button", { name: /^HSK 1/ }).click();
    await heading("Tu clase de hoy").waitFor();
    await page.locator("[data-recalc=false]").waitFor();
    check("ofrece solo repasar", await page.getByRole("link", { name: "Solo repasar · 12" }).isVisible(), await card.innerText());
    const at = {};
    for (const m of [15, 30, 60]) { await card.getByText(`${m} min`, { exact: true }).click(); at[m] = await card.locator(".cla-amount").evaluateAll((l) => l.reduce((n, x) => n + Number(x.textContent.match(/(\d+) min/)[1]), 0)); }
    console.log(`   minutos: ${JSON.stringify(at)}`);
    check("cada duración anuncia más minutos", Number(at[15]) < Number(at[30]) && Number(at[30]) < Number(at[60]), at);
    await card.getByText("15 min", { exact: true }).click();
    await fits("por empezar");
    await shot("empezar");
    check("la hoja trae todas las partes, sin gramática", (await card.locator(".cla-row").count()) >= 5 && !(await card.innerText()).includes("Gramática"), await card.innerText());
    await page.getByRole("button", { name: /Cambiar$/ }).click();
    await btn("Seguir en HSK 1").click();
    await card.getByText("15 min", { exact: true }).click();

    // Sin red: lo dice y deja intentarlo otra vez.
    await context.setOffline(true);
    await page.getByRole("button", { name: "Empezar la clase" }).click();
    check("sin red lo dice", await page.getByText(/^No pude empezar la clase/).waitFor().then(() => true, () => false));
    await context.setOffline(false);
    await page.getByRole("button", { name: "Empezar la clase" }).click();
    await page.waitForURL(/\/estudiante\/clase$/);
    const go = page.getByRole("button", { name: /^(Empezar|Seguir con la clase|Terminar la clase)$/ });
    await go.waitFor();
    let { plan } = await stored();
    const { minutes } = await stored();
    console.log(`   ${minutes} min · ${plan.blocks.map((b) => `${b.kind} ${b.size}`).join(" · ")}`);
    check("empieza la de 15, sin gramática", minutes === 15 && !plan.blocks.some((b) => b.kind === "gramatica"), plan.blocks.map((b) => b.kind));
    check("sin franja de laboratorio", !/laboratorio|piloto/i.test(await page.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll("footer, script, nav, aside").forEach((e) => e.remove()); return b.textContent; })));
    await shot("bloque");

    const visible = async (l) => (await l.count()) > 0 && (await l.first().isVisible()) && (await l.first().isEnabled());
    const step = async () => {
      for (const l of [btn("Siguiente"), btn("Terminar"), page.getByRole("button", { name: /^Siguiente palabra/ }), btn("Comprobar"), btn("Saltar"), btn("Mostrar respuesta"), page.getByRole("button", { name: /^Bien/ })]) if (await visible(l)) return l.first().click();
      if (await visible(btn("No la sé"))) return btn("No la sé").click();
      if (await visible(btn("Seguir con la clase"))) return btn("Seguir con la clase").click();
      if (await visible(btn("No sé"))) return btn("No sé").click();
      const option = page.locator("main ul button[aria-pressed=false]:enabled");
      if (await visible(option)) return option.first().click();
      await page.waitForTimeout(80);
    };
    const between = page.locator("main [role=progressbar][aria-label='Avance de la clase']");
    const leave = async () => {
      await btn("Salir").click();
      await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Salir" }).click();
      await page.waitForURL((u) => /\/es\/?$/.test(u.pathname));
    };
    for (let i = 0; i < plan.blocks.length; i++) {
      const { kind } = plan.blocks[i];
      await page.waitForFunction((n) => document.querySelector("main [aria-label='Avance de la clase'][aria-valuemax]")?.getAttribute("aria-valuenow") === String(n) && [...document.querySelectorAll("main button")].some((b) => /^(Empezar|Seguir con la clase|Terminar la clase)$/.test(b.textContent) && !b.disabled), i);
      const empty = (await go.innerText()) !== "Empezar";
      await go.click();
      if (empty) { console.log(`   ${kind}: sin material`); continue; }
      await between.waitFor({ state: "detached" });
      await page.waitForTimeout(300);
      if (kind === "escuchar") {
        // Salir a mitad: Inicio dice en qué bloque va, y «Seguir» vuelve a él.
        for (let k = 0; k < 4; k++) await step();
        await leave();
        const resume = page.getByRole("link", { name: /^Seguir la clase/ });
        await resume.waitFor();
        await settled();
        const text = await card.innerText();
        check("Inicio dice en qué bloque va", /Vas en Escuchar\n/.test(text) && (await card.locator("[data-s=hecha]").count()) === i && /quedan? \d+ min/.test(text), text);
        await fits("a medias");
        await shot("medias");
        await resume.click();
        await page.waitForURL(/\/estudiante\/clase$/);
        await heading("Escuchar").waitFor();
        await page.reload();
        await heading("Escuchar").waitFor();
        check("al seguir y al recargar va al mismo bloque", true);
        await btn("Empezar").click();
        await between.waitFor({ state: "detached" });
      }
      const t0 = Date.now();
      while (!(await between.count()) && !(await heading("Clase terminada").count()) && !(await page.getByText("Cerrando la clase…").count())) {
        if (Date.now() - t0 > 60_000) { await shot(`atascado-${kind}`); throw new Error(`Atascado en ${kind}`); }
        await step().catch(() => {});
      }
      // Al terminar «¿Ya las sabes?» el plan recibe sus palabras nuevas.
      if (kind === "comprobar") ({ plan } = await stored());
    }
    await heading("Clase terminada").waitFor({ timeout: 50_000 });
    await page.getByRole("link", { name: "Ir al inicio" }).click();
    await page.waitForURL((u) => /\/es\/?$/.test(u.pathname));
    await card.getByText("Conociste").waitFor();
    await settled();
    const text = await card.innerText();
    console.log(`   ${text.replace(/\n+/g, " / ")}`);
    check("Inicio da la clase por terminada", text.includes("Clase terminada") && /\d+ de \d+ a la primera/.test(text), text);
    await fits("terminada");
    await shot("terminada");
    await btn("Hacer otra clase").click();
    await heading("Otra clase para hoy").waitFor();
    await shot("otra");
    await page.getByRole("button", { name: "Empezar la clase" }).click();
    await page.waitForURL(/\/estudiante\/clase$/);
    await btn("Empezar").waitFor();
    const second = await stored();
    check("la segunda es otra clase, desde el primer bloque", second.block === 0 && second.finished_at === null && (await between.getAttribute("aria-valuenow")) === "0", second.block);

    // Una clase con gramática, empezada en el laboratorio, sigue allí.
    await db.from("student_classes").update({ plan: { ...second.plan, blocks: [...second.plan.blocks, { kind: "gramatica", size: 1, why: "x", items: ["x"] }] } }).eq("id", second.id);
    await page.goto(base);
    check("la del laboratorio enlaza al laboratorio", /\/lab\/clase$/.test((await page.getByRole("link", { name: /^Seguir la clase/ }).getAttribute("href")) ?? ""));
    await page.goto(`${base}/estudiante/clase`);
    check("y por enlace directo también", await page.waitForURL(/\/lab\/clase$/).then(() => true, () => false));

    // Una clase ilegible no deja a Inicio sin clase.
    await db.from("student_classes").update({ plan: { version: 99 } }).eq("id", second.id);
    await page.goto(base);
    await page.getByRole("button", { name: "Empezar la clase" }).click();
    check("con una clase ilegible se puede empezar otra", await btn("Empezar").waitFor().then(() => true, () => false));
    for (const [locale, name] of [["en", "Your class today"], ["zh", "今日课程"]]) {
      await page.goto(base.replace(/es$/, locale));
      check(`en ${locale} la tarjeta sale traducida`, await card.getByText(name, { exact: true }).waitFor().then(() => true, () => false));
    }
  }
} catch (e) {
  await page?.screenshot({ path: path.join(dir, "..", "..", "test-results", "clase-en-inicio-fallo.png") }).catch(() => {});
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
