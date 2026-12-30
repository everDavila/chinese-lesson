// Con 101 palabras atrasadas, lo que se aprendió en la clase de ayer se repasa hoy y no al final de la cola
// (reviewQueue, class-plan.ts). Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/lo-de-ayer.mjs [puerto=3075] [archivo .png de la portada del bloque]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}/es`;
const shot = process.argv[3];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(112)).map((r) => r.sense_id);
const [due, yesterday, missed] = [ids.slice(0, 101), ids.slice(101, 105), ids.slice(105)];
const email = `atraso-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1, class_minutes: 15 }).select("student_id"));
  must(await db.from("student_word_state").insert(due.map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2 + i / 10), updated_at: ago(3 + i / 10) }))).select("sense_id"));
  // La clase de ayer terminó hace 24 horas menos un cuarto: sus palabras vencen dentro de 15 minutos.
  const learnedAt = new Date(Date.now() - 86_400_000 + 900_000).toISOString();
  must(await db.from("student_word_state").insert(yesterday.map((sense_id) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: new Date(Date.now() + 900_000).toISOString(), updated_at: learnedAt }))).select("sense_id"));
  const plan = { version: 1, minutes: 15, note: "x", newSenses: yesterday, blocks: [{ kind: "nuevas", why: "x", size: 4, senses: yesterday }] };
  const day = new Date(Date.now() - 86_400_000 - 5 * 3_600_000).toISOString().slice(0, 10);
  must(await db.from("student_classes").insert({ student_id: student, day, minutes: 15, plan, block: 1, created_at: learnedAt, finished_at: learnedAt }).select("id"));
  // Las oyó todas hoy: la clase va directo a las tarjetas (con frases primero, en abre-con-frases.mjs).
  must(await db.from("student_answers").insert([...due, ...yesterday].map((sense_id) => ({ student_id: student, sense_id, exercise: "escuchar", hit: true, at: ago(0) }))).select("id"));
  // Siete que no supo en otra clase: hoy se enseñan sin preguntar y el plan sale completo.
  must(await db.from("student_answers").insert(missed.map((sense_id) => ({ student_id: student, sense_id, exercise: "comprobar", hit: false, error_kind: "gave_up", at: ago(3) }))).select("id"));
  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(base);
  const card = page.locator("section[aria-labelledby=today-title]");
  await card.getByRole("button", { name: "Empezar la clase", exact: true }).click();
  await page.waitForURL(/\/estudiante\/clase$/);
  const today = must(await db.from("student_classes").select("id, plan").eq("student_id", student).is("finished_at", null).single());
  const review = today.plan.blocks.find((b) => b.kind === "repaso");
  check("las cuatro de ayer van al principio, aunque les falten 15 minutos", yesterday.every((id) => review.senses.slice(0, 8).includes(id)), review.senses.slice(0, 8).map((id) => ids.indexOf(id)));
  check("alternadas con lo más atrasado", due.slice(-4).every((id) => review.senses.slice(0, 8).includes(id)));
  const start = page.locator("main").getByRole("button", { name: "Empezar", exact: true });
  await start.waitFor();
  const intro = await start.locator("xpath=ancestor::main[1]").innerText();
  check("la portada del bloque dice qué trae", /Repasas lo de tus últimas clases y las palabras que llevas más tiempo sin repasar\. Otras \d+ quedan para las próximas clases\./.test(intro), intro);
  check("nada se sale de la pantalla", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (shot) await page.screenshot({ path: shot });
  // Valora la primera, que aún no vencía: tiene que contar como un repaso normal.
  await start.click();
  const rate = page.getByRole("button", { name: /^Bien/ });
  await page.getByRole("button", { name: "Mostrar respuesta" }).click();
  await rate.click();
  const first = review.senses[0];
  let state;
  for (let i = 0; i < 20; i++) {
    state = must(await db.from("student_word_state").select("interval_days, due_at").eq("student_id", student).eq("sense_id", first).eq("skill", "recognize").single());
    if (state.interval_days > 0) break;
    await page.waitForTimeout(500);
  }
  check("la primera es de ayer y su repaso quedó guardado", yesterday.includes(first) && state.interval_days > 0 && Date.parse(state.due_at) > Date.now() + 43_200_000, state);
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 500) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
