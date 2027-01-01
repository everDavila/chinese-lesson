// Sale una versión nueva de Renshi con la página abierta: empezar la clase y pasar de bloque tienen que seguir
// funcionando. Usa dos compilaciones de verdad, con identificadores distintos, y cambia una por otra en el mismo puerto.
// Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Antes: compilar dos veces contra la base de desarrollo, cada una con otra NEXT_SERVER_ACTIONS_ENCRYPTION_KEY (32 bytes
// al azar en base64), y guardar cada `.next` como `.next-a` y `.next-b`.
// Uso: node --env-file=.env.dev.local tests/scripts/version-nueva.mjs [puerto=3075]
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

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(18)).map((r) => r.sense_id);
const [due, missed] = [ids.slice(0, 5), ids.slice(5)];
const email = `version-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1, class_minutes: 15 }).select("student_id"));
  must(await db.from("student_word_state").insert(due.map((sense_id) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2), updated_at: ago(9) }))).select("sense_id"));
  must(await db.from("student_answers").insert(missed.map((sense_id) => ({ student_id: student, sense_id, exercise: "comprobar", hit: false, error_kind: "gave_up", at: ago(3) }))).select("id"));
  await serve("a");
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  let unknown = 0;
  page.on("response", (r) => { if (r.headers()["x-nextjs-action-not-found"] === "1") unknown++; });
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const classes = async () => must(await db.from("student_classes").select("*").eq("student_id", student));
  const at = (k) => page.waitForFunction((n) => document.querySelector("[aria-label='Avance de la clase']")?.getAttribute("aria-valuenow") === String(n), k);
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante/clase`);
  await btn("Empezar la clase").waitFor();
  check("el enlace de la cita, sin clase empezada, lleva a Inicio", /\/es$/.test(new URL(page.url()).pathname), page.url());

  await serve("b");
  await btn("Empezar la clase").click();
  await page.waitForURL(/\/estudiante\/clase$/);
  await at(0);
  check("el servidor nuevo no reconoció a la página vieja", unknown > 0, unknown);
  check("aun así la clase empieza, con un solo toque y una sola vez", (await classes()).length === 1);
  await btn("Empezar").and(page.locator(":enabled")).click();
  await btn("Ver ficha completa").waitFor();

  // Otra versión, a mitad de «Repasar».
  const before = unknown;
  await serve("a");
  // El aviso de recarga reciente evita bucles: aquí se simula que pasó más de medio minuto.
  await page.evaluate(() => sessionStorage.removeItem("renshi:recarga"));
  for (let i = 0; i < 5; i++) {
    await btn("Ver ficha completa").click();
    await page.getByRole("button", { name: /^Bien/ }).click();
    await wait(300);
  }
  const more = page.getByRole("button", { name: /^(Seguir con la clase|Terminar)$/ });
  await more.or(page.locator("[aria-label='Avance de la clase']")).first().waitFor();
  if (await more.first().isVisible().catch(() => false)) await more.first().click();
  await at(1);
  await btn("Empezar").and(page.locator(":enabled")).waitFor();
  check("a mitad de un bloque tampoco la reconoció", unknown > before, [before, unknown]);
  let cls, cards = [];
  for (let i = 0; i < 40; i++) {
    [cls] = await classes();
    cards = must(await db.from("student_events").select("sense_id").eq("student_id", student).eq("outcome", "correct"));
    if (cls.block === 1 && cards.length >= 5) break;
    await wait(250);
  }
  check("sigue en el bloque siguiente y el anterior quedó hecho", cls.block === 1, cls.block);
  check("las cinco tarjetas llegaron, una vez cada una", cards.length === 5 && new Set(cards.map((c) => c.sense_id)).size === 5, cards.length);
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
