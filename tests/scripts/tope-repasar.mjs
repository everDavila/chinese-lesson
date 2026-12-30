// «Repasar» tiene tope de tiempo: a quien se queda estudiando cada ficha, la clase lo pasa a lo siguiente al valorar, sin
// cortar la tarjeta, y al volver no le repite el repaso (reviewLimitMs, class-plan.ts). El reloj del navegador se adelanta.
// Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/tope-repasar.mjs [puerto=3075] [carpeta de capturas] [ancho=390] [light|dark]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}/es`;
const shots = process.argv[3];
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(110)).map((r) => r.sense_id);
const [due, missed] = [ids.slice(0, 101), ids.slice(101)];
const email = `atraso-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1, class_minutes: 15 }).select("student_id"));
  must(await db.from("student_word_state").insert(due.map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2 + i / 10), updated_at: ago(3 + i / 10) }))).select("sense_id"));
  // Ya las oyó todas hoy: la clase no abre con frases y este recorrido va directo a las tarjetas (lo otro, en abre-con-frases.mjs).
  must(await db.from("student_answers").insert(due.map((sense_id) => ({ student_id: student, sense_id, exercise: "escuchar", hit: true, at: ago(0) }))).select("id"));
  // Nueve que no supo en otra clase: hoy se enseñan sin preguntar y el plan sale completo.
  must(await db.from("student_answers").insert(missed.map((sense_id) => ({ student_id: student, sense_id, exercise: "comprobar", hit: false, error_kind: "gave_up", at: ago(3) }))).select("id"));
  page = await (await browser.newContext({ viewport: { width: Number(process.argv[4] ?? 390), height: 844 }, colorScheme: process.argv[5] ?? "light", deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const screen = () => page.locator("main").first().innerText();
  const btn = (name) => page.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
  const row = async () => must(await db.from("student_classes").select("id, block, active_ms, plan").eq("student_id", student).single());
  const until = async (ok) => { for (let i = 0; i < 40; i++) { const r = await row(); if (ok(r)) return r; await page.waitForTimeout(250); } return row(); };
  const card = async (seconds) => {
    await btn("Mostrar respuesta").click();
    await btn(/^Bien/).waitFor();
    await page.clock.fastForward(seconds * 1000);
    await btn(/^Bien/).click();
  };
  await page.clock.install();
  await page.goto(base);
  await btn("Empezar la clase").click();
  await page.waitForURL(/\/estudiante\/clase$/);
  await btn("Empezar").waitFor();
  const intro = await screen();
  await shot("1-portada-repasar");
  check("la portada avisa que son hasta 16", /Hasta 16 palabras · unos 5 min/.test(intro), intro);
  await btn("Empezar").click();
  // Dos fichas de dos minutos: cuatro minutos, aún dentro del tope.
  await card(120);
  await card(120);
  check("antes del tope sigue la tarjeta 3", await page.getByText("3 / 16").first().waitFor({ timeout: 5000 }).then(() => true, () => false));
  // Una pausa larga no gasta el tope.
  await page.clock.fastForward(3_600_000 / 6);
  await page.keyboard.press("Shift");
  await card(20);
  check("una pausa de diez minutos no cuenta", await page.getByText("4 / 16").first().waitFor({ timeout: 5000 }).then(() => true, () => false));
  await btn("Mostrar respuesta").click();
  await page.clock.fastForward(100_000);
  check("al cumplirse, la ficha abierta no se corta", await btn(/^Bien/).isVisible());
  await btn(/^Bien/).click();
  check("al valorarla pasa a «¿Ya las sabes?» o a las nuevas", await page.getByRole("heading", { level: 1, name: /Ya las sabes|Palabras nuevas/ }).waitFor({ timeout: 10_000 }).then(() => true, () => false), await screen());
  await btn("Empezar").waitFor();
  check("dice qué pasó con lo que faltaba", /Lo que faltó del repaso queda para otra clase/.test(await screen()), await screen());
  check("nada se sale de la pantalla", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot("2-despues-del-tope");
  const moved = await until((r) => r.block === 1);
  check("la base guarda que pasó de bloque", moved.block === 1, moved.block);
  const events = await (async () => { for (let i = 0; i < 40; i++) { const e = must(await db.from("student_events").select("sense_id").eq("student_id", student)); if (e.length >= 4) return e; await page.waitForTimeout(250); } return []; })();
  check("se guardaron las cuatro respuestas", events.length === 4, events.length);
  const pending = async () => must(await db.from("student_word_state").select("sense_id").eq("student_id", student).in("sense_id", moved.plan.blocks[0].senses).lte("due_at", new Date().toISOString()));
  let left = await pending();
  for (let i = 0; i < 40 && left.length > 12; i++) { await page.waitForTimeout(250); left = await pending(); }
  check("las doce que faltan siguen pendientes", left.length === 12, left.length);
  // Quien salió con el tiempo ya gastado (y la página cerrada) no vuelve a la portada de «Repasar».
  must(await db.from("student_classes").update({ block: 0, active_ms: 564_000 }).eq("student_id", student).select("id"));
  await page.close();
  page = await browser.contexts()[0].newPage();
  await page.goto(base);
  await page.getByRole("link", { name: "Seguir la clase" }).click();
  check("al retomar sin tiempo de repaso, va a lo siguiente", await page.getByRole("heading", { level: 1, name: /Ya las sabes|Palabras nuevas/ }).waitFor({ timeout: 15_000 }).then(() => true, () => false), await screen());
  check("y la base también", (await until((r) => r.block === 1)).block === 1);
  // Y con tiempo de sobra, sigue donde iba.
  must(await db.from("student_classes").update({ block: 0, active_ms: 60_000 }).eq("student_id", student).select("id"));
  await page.close();
  page = await browser.contexts()[0].newPage();
  await page.goto(base);
  await page.getByRole("link", { name: "Seguir la clase" }).click();
  check("al retomar con tiempo, sigue en Repasar con las 12", await page.getByText(/Hasta 12 palabras/).waitFor({ timeout: 15_000 }).then(() => true, () => false), await screen());
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 500) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
