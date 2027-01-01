// Volver a Renshi con 101 palabras por repasar: la clase trae dos nuevas y el resto del rato va en repasar (regla 2 de
// BRIEF-CLASE-DE-HOY.md). Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/volver-con-atraso.mjs [puerto=3075] [archivo .png de la portada]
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
  // Nueve que no supo en otra clase: hoy se enseñan sin preguntar y el plan sale completo.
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
  await card.getByRole("button", { name: "Empezar la clase", exact: true }).waitFor();
  if (shot) await page.waitForTimeout(500).then(() => page.screenshot({ path: shot }));
  const text = await card.innerText();
  check("la hoja dice cuántas nuevas van", /Palabras nuevas\s+2 palabras/.test(text), text);
  check("nada se sale de la pantalla", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await card.getByRole("button", { name: "Empezar la clase", exact: true }).click();
  await page.waitForURL(/\/estudiante\/clase$/);
  const { plan } = must(await db.from("student_classes").select("plan").eq("student_id", student).single());
  const of = (kind) => plan.blocks.find((b) => b.kind === kind);
  check("dos nuevas, de las que no supo", plan.newSenses.length === 2 && plan.newSenses.every((id) => missed.includes(id)), plan.newSenses);
  check("y al llegar a ellas se dice por qué", /van solo 2 palabras nuevas.*101 por repasar/s.test(of("nuevas")?.why), of("nuevas")?.why);
  check("el rato que sobra va en repasar: 16 en vez de 10", of("repaso")?.size === 16, of("repaso")?.size);
  check("lo más atrasado va primero", of("repaso")?.senses[0] === due[100]);
  check("Completar usa las dos nuevas", plan.newSenses.every((id) => of("completar")?.senses.includes(id)), of("completar"));
  await page.locator("main").getByRole("button", { name: "Empezar", exact: true }).waitFor();
  check("la clase abre", true);
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 500) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
