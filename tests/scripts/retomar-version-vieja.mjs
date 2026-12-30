// Retomar la clase con una página más vieja que el servidor: se publicó otra versión mientras Inicio o las tarjetas estaban
// abiertas. Lo que le pasó a Ever el 2026-12-29 a las 22:22. Mismos preparativos que version-nueva.mjs.
// Uso: node --env-file=.env.dev.local tests/scripts/retomar-version-vieja.mjs [puerto=3075]
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, renameSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const port = process.argv[2] ?? "3075";
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
if (!existsSync(".next-a") || !existsSync(".next-b") || existsSync(".next")) throw new Error("Faltan .next-a y .next-b, o sobra .next.");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

let server = null, which = null;
async function stop() {
  if (!server) return;
  const gone = new Promise((r) => server.once("exit", r));
  if (process.platform === "win32") execFileSync("taskkill", ["/F", "/T", "/PID", String(server.pid)], { stdio: "ignore" });
  else server.kill();
  await gone;
  server = null;
  for (let i = 0; ; i++) try { renameSync(".next", `.next-${which}`); break; } catch (e) { if (i > 20) throw e; await wait(250); }
}
async function serve(version) {
  await stop();
  which = version;
  renameSync(`.next-${version}`, ".next");
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], { stdio: "ignore" });
  for (let i = 0; i < 100; i++) { if (await fetch(base).then(() => true, () => false)) return; await wait(200); }
  throw new Error("El servidor no arrancó.");
}

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(40)).map((r) => r.sense_id);
const [due, missed] = [ids.slice(0, 30), ids.slice(30)];
const email = `version-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1, class_minutes: 15 }).select("student_id"));
  must(await db.from("student_word_state").insert(due.map((sense_id) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2), updated_at: ago(9) }))).select("sense_id"));
  // Las oyó todas hoy: la clase va directo a las tarjetas (con frases primero, en abre-con-frases.mjs).
  must(await db.from("student_answers").insert(due.map((sense_id) => ({ student_id: student, sense_id, exercise: "escuchar", hit: true, at: ago(0) }))).select("id"));
  must(await db.from("student_answers").insert(missed.map((sense_id) => ({ student_id: student, sense_id, exercise: "comprobar", hit: false, error_kind: "gave_up", at: ago(3) }))).select("id"));
  await serve("a");
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  let unknown = 0;
  page.on("response", (r) => { if (r.headers()["x-nextjs-action-not-found"] === "1") unknown++; });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const classes = async () => must(await db.from("student_classes").select("*").eq("student_id", student));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const ctx = page.context();
  const row = async () => (await classes())[0];
  const until = async (ok) => { let r; for (let i = 0; i < 48; i++) { r = await row(); if (ok(r)) return r; await wait(250); } return r; };
  const cards = async () => must(await db.from("student_events").select("id").eq("student_id", student)).length;
  const put = async (active_ms) => must(await db.from("student_classes").update({ block: 0, active_ms }).eq("student_id", student).select("id"));
  const again = async () => { await page.close(); page = await ctx.newPage(); page.setDefaultTimeout(20_000); page.on("response", (r) => { if (r.headers()["x-nextjs-action-not-found"] === "1") unknown++; }); };
  const go = page => page.getByRole("link", { name: "Seguir la clase" });
  const bar = async () => page.locator("[aria-label='Avance de la clase']").getAttribute("aria-valuenow", { timeout: 15_000 }).catch(() => null);
  await page.goto(base);
  await btn("Empezar la clase").click();
  await btn("Empezar").and(page.locator(":enabled")).waitFor();

  // 1. Inicio abierto con la versión vieja y el tiempo de repaso ya gastado.
  await put(564_436);
  await again();
  await page.goto(base);
  await go(page).waitFor();
  await serve("b");
  unknown = 0;
  await go(page).click();
  let r = await until((x) => x.block === 1);
  await wait(1500);
  console.log("  rechazos", unknown, "bloque en pantalla", await bar());
  check("1. retomar sin tiempo de repaso: se guarda el paso", r.block === 1, r.block);
  check("1. y la parte siguiente se puede empezar", await btn("Empezar").and(page.locator(":enabled")).waitFor().then(() => true, () => false), (await page.locator("main").first().innerText()).slice(0, 300));

  // 2. En las tarjetas, sale otra versión y toca «Salir».
  await put(60_000);
  await again();
  await page.goto(base);
  await go(page).click();
  await btn("Empezar").and(page.locator(":enabled")).click();
  await btn("Mostrar respuesta").waitFor();
  await serve("a");
  unknown = 0;
  const n = await cards();
  await btn("Mostrar respuesta").click();
  await wait(1500);
  await page.getByRole("button", { name: /^Bien/ }).click();
  await wait(1500);
  await page.getByRole("button", { name: /^Salir/ }).first().click();
  const sure = page.locator("[role=dialog],[role=alertdialog]").getByRole("button", { name: "Salir", exact: true });
  if (await sure.first().waitFor({ timeout: 2000 }).then(() => true, () => false)) await sure.first().click();
  await page.waitForURL(/\/es$/);
  let c = await cards();
  for (let i = 0; i < 20 && c <= n; i++) { await wait(250); c = await cards(); }
  console.log("  rechazos", unknown);
  check("2. «Salir» con la página vieja: la tarjeta llega", c === n + 1, [n, c]);
  await go(page).click();
  r = await until((x) => x.active_ms > 60_000);
  check("2. y el tiempo también, al retomarla", r.active_ms > 60_000, r.active_ms);

  // 3. En las tarjetas, sale otra versión, responde y cierra la pestaña.
  await put(60_000);
  await again();
  await page.goto(base);
  await go(page).click();
  await btn("Empezar").and(page.locator(":enabled")).click();
  await btn("Mostrar respuesta").waitFor();
  await serve("b");
  const m = await cards();
  await btn("Mostrar respuesta").click();
  await page.getByRole("button", { name: /^Bien/ }).click();
  await wait(1500);
  await again();
  await page.goto(base);
  c = await cards();
  for (let i = 0; i < 40 && c <= m; i++) { await wait(250); c = await cards(); }
  check("3. cerrar la pestaña con la página vieja: la tarjeta llega al volver", c === m + 1, [m, c]);
  // 4. Deja las tarjetas abiertas, sale otra versión, cambia de ventana y vuelve: el caso de Ever.
  const see = (state) => page.evaluate((v) => { Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, state);
  await put(1_000);
  await again();
  await page.goto(base);
  await go(page).click();
  await btn("Empezar").and(page.locator(":enabled")).click();
  await btn("Mostrar respuesta").waitFor();
  await serve("a");
  await put(564_436);
  unknown = 0;
  await btn("Mostrar respuesta").click();
  await wait(1500);
  await page.locator("h1, h2").first().click({ force: true });
  await see("hidden");
  await wait(2500);
  console.log("  rechazos al cambiar de ventana", unknown);
  await see("visible");
  r = await until((x) => x.block === 1);
  check("4. al volver a la ventana, la página se pone al día y sigue", r.block === 1 && (await bar()) === "1", [r.block, page.url(), (await page.locator("main").first().innerText()).slice(0, 200)]);
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("body").innerText().catch(() => ""))?.slice(0, 700) });
} finally {
  await browser.close();
  await stop();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
