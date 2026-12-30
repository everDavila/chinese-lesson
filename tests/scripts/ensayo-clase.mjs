// Ensayo general: un alumno que vuelve con 101 palabras por repasar toca el enlace de su cita en el celular, entra y
// hace su clase entera. Mira en cada pantalla que nada se salga, tape o mida menos de 44 px. Contra la base de
// DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/ensayo-clase.mjs [puerto=3075] [chromium|webkit] [minutos=30] [carpeta de capturas]
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import * as playwright from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}`;
const engine = process.argv[3] ?? "chromium";
const minutes = Number(process.argv[4] ?? 30);
const shots = process.argv[5];
if (shots) mkdirSync(shots, { recursive: true });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(114)).map((r) => r.sense_id);
const email = `ensayo-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await playwright[engine].launch();
let page;
try {
  must(await db.from("student_word_state").insert(ids.map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: i < 101 ? 0 : 4, due_at: i < 101 ? ago(2 + i / 10) : ago(-3), updated_at: ago(3 + i / 10) }))).select("sense_id"));
  page = await (await browser.newContext({ ...playwright.devices["iPhone 13"], locale: "es-PE", reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  // WebKit avisa así de las precargas que cancela al cambiar de página: no son un fallo de la app.
  page.on("pageerror", (e) => /due to access control checks/.test(e.message) || check("sin errores de página", false, e.message));
  page.on("console", (m) => m.type() === "error" && console.log(`   consola: ${m.text().slice(0, 200)}`));
  page.on("response", (r) => r.status() >= 400 && console.log(`   ${r.status()} ${r.url().slice(0, 140)}`));
  let n = 0;
  const noted = new Set();
  const look = async (name) => {
    if (shots) await page.screenshot({ path: path.join(shots, `${engine}-${String(++n).padStart(2, "0")}-${name}.png`) });
    const bad = await page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push(`se sale: ${document.documentElement.scrollWidth}`);
      for (const b of document.querySelectorAll("main button:enabled, [role=dialog] button:enabled")) {
        const r = b.getBoundingClientRect();
        if (!r.width || !b.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
        const what = (b.getAttribute("aria-label") || b.textContent).trim().slice(0, 30);
        if (r.width < 44 || r.height < 44) out.push(`chico: «${what}» ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
      return out;
    });
    for (const b of bad) if (!noted.has(b)) { noted.add(b); console.log(`   ${name}: ${b}`); }
  };
  const visible = async (l) => (await l.count()) > 0 && (await l.first().isVisible()) && (await l.first().isEnabled());
  const btn = (name, exact = true) => page.getByRole("button", { name, exact });

  // El enlace de la cita, sin sesión en ese navegador.
  await page.goto(`${base}/estudiante/clase`);
  await page.locator("input[type=email]").waitFor();
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.getByRole("button", { name: /^(HSK 1|Empezar la clase)/ }).or(page.getByRole("button", { name: /HSK 1/ })).first().waitFor();
  const landed = new URL(page.url()).pathname;
  // Sin clase empezada, la portada es la tarjeta de Inicio.
  check("tras entrar queda en Inicio, con su clase", /^\/(es)?$/.test(landed), landed);
  // De nuevo desde cero: Next conserva oculta la pantalla de entrar, y su <main> estorba a este recorrido.
  await page.goto(`${base}/estudiante/clase`);
  const level = page.getByRole("button", { name: /^HSK 1/ });
  await level.or(btn("Empezar la clase")).first().waitFor();
  await look("al-entrar");
  if (await visible(level)) await level.click();
  await btn("Empezar la clase").waitFor();
  await page.getByText(`${minutes} min`, { exact: true }).click();
  await page.waitForTimeout(400);
  await look("portada");
  console.log((await page.locator("main").innerText()).split("\n").filter(Boolean).map((l) => `     | ${l}`).join("\n"));
  await btn("Empezar la clase").click();
  await page.waitForURL(/\/estudiante\/clase$/);
  // Otra vez desde cero, para que Inicio no quede oculto detrás.
  await page.goto(`${base}/estudiante/clase`);
  const goName = /^(Empezar|Seguir con la clase|Terminar la clase)$/;
  await page.getByRole("button", { name: goName }).waitFor();
  const stored = async () => must(await db.from("student_classes").select("*").eq("student_id", student).single());
  console.log(`   ${(await stored()).plan.blocks.map((b) => `${b.kind} ${b.size}`).join(" · ")}`);

  const step = async () => {
    for (const l of [btn("Siguiente"), btn("Terminar"), btn(/^Siguiente palabra/, false), btn("Comprobar"), btn("Saltar"), btn("Seguir con la clase"), btn("Ver ficha completa"), btn(/^Bien/, false)]) if (await visible(l)) { await l.first().click(); return "sigue"; }
    const field = page.locator("main input[type=text]:not([readonly]), main input:not([type]):not([readonly]), main textarea:not([readonly])");
    if ((await visible(field)) && !(await field.first().inputValue())) { await field.first().fill("a"); return "escribe"; }
    if (await visible(btn("No sé"))) { await btn("No sé").click(); return "no-se"; }
    for (const l of [page.locator("main ul button[aria-pressed=false]:enabled"), page.locator("main button[aria-label^='Poner']:enabled, main [aria-label^='Palabras'] button:enabled:not([aria-disabled]), main [aria-label^='Piezas'] button:enabled")]) if (await visible(l)) { await l.first().click(); return "elige"; }
    await page.waitForTimeout(80);
  };
  const between = page.locator("main [role=progressbar][aria-label='Avance de la clase']");
  const finished = page.getByRole("heading", { name: "Clase terminada" });
  for (let i = 0; i < 14; i++) {
    const { plan } = await stored();
    if (i >= plan.blocks.length) break;
    await page.waitForFunction((k) => document.querySelector("[aria-label='Avance de la clase']")?.getAttribute("aria-valuenow") === String(k), i);
    const go = page.getByRole("button", { name: goName });
    await go.and(page.locator(":enabled")).waitFor();
    const { kind } = (await stored()).plan.blocks[i];
    await look(`${kind}-0-intro`);
    const empty = (await go.innerText()) !== "Empezar";
    await go.click();
    if (empty) { console.log(`   ${kind}: sin material`); continue; }
    await between.waitFor({ state: "detached" });
    await page.waitForTimeout(400);
    await look(`${kind}-1-pregunta`);
    const t0 = Date.now();
    const taken = new Set();
    while (!(await between.count()) && !(await finished.count()) && !(await page.getByText("Cerrando la clase…").count())) {
      if (Date.now() - t0 > 60_000) { await look(`${kind}-atascado`); throw new Error(`Atascado en ${kind}`); }
      const did = await step().catch(() => null);
      if (did && did !== "sigue" && taken.size < 4 && !taken.has(did)) { taken.add(did); await page.waitForTimeout(350); if (!(await between.count())) await look(`${kind}-2-${did}`); }
    }
    console.log(`   ${kind}: ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  await finished.waitFor({ timeout: 50_000 });
  await look("cierre");
  console.log((await page.locator("main").innerText()).split("\n").filter(Boolean).slice(0, 14).map((l) => `     | ${l}`).join("\n"));
  const done = await stored();
  check("la clase quedó terminada", !!done.finished_at);
  const size = done.plan.blocks.filter((b) => b.kind === "repaso").reduce((n, b) => n + b.size, 0);
  const said = new RegExp(`Repasaste ${size} palabras\\. De aquí a mañana te tocan \\d+, y en cada clase va una parte\\.`);
  check("el cierre cuenta las repasadas", said.test(await page.locator("main").innerText()), size);
  await page.goto(`${base}/es`);
  await page.locator("section[aria-labelledby=today-title]").waitFor();
  check("Inicio también las cuenta", said.test(await page.locator("section[aria-labelledby=today-title]").innerText()), size);
  await look("inicio-despues");
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 500) });
  if (shots) await page?.screenshot({ path: path.join(shots, `${engine}-99-fallo.png`) }).catch(() => {});
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
