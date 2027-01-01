// «Clase de hoy» del laboratorio abre con frases de oído y no con tarjetas (openingBlock, class-plan.ts), y la de Inicio no: se responden, se puede salir a mitad y
// volver a las que faltan, y después viene «Repasar» con su tope entero.
// Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/abre-con-frases.mjs [puerto=3075] [carpeta de capturas] [ancho=390] [light|dark] [antes]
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
const email = `frases-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1, class_minutes: 15 }).select("student_id"));
  must(await db.from("student_word_state").insert(due.map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2 + i / 10), updated_at: ago(3 + i / 10) }))).select("sense_id"));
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
  await page.goto(base);
  await btn("Empezar la clase").waitFor();
  check("la clase de Inicio no abre con frases", !/Escuchar frases/.test(await page.locator("main").first().textContent()));
  const lab = `${base}/lab/clase`;
  await page.goto(lab);
  await btn("Empezar la clase").waitFor();
  await shot("0-clase");
  if (process.argv[6] === "antes") throw new Error("solo la captura de antes");
  check("la franja dice que es un piloto", /Piloto en prueba/.test(await page.locator("body").innerText()));
  await btn("Empezar la clase").click();
  await btn("Empezar").waitFor();
  const plan = (await row()).plan;
  check("la clase abre con frases y sigue con el repaso", plan.blocks[0].kind === "frases" && plan.blocks[1].kind === "repaso", plan.blocks.map((b) => b.kind));
  check("ninguna de las frases es de una palabra del repaso", plan.blocks[0].senses.every((id) => !plan.blocks[1].senses.includes(id)));
  check("y no vuelve a haber «Escuchar» en la de 15", !plan.blocks.some((b) => b.kind === "escuchar"));
  const intro = await screen();
  check("la portada dice qué es y cuánto dura", /Escuchar frases[\s\S]*Para entrar en calor[\s\S]*5 frases · unos 2 min/.test(intro), intro);
  check("nada se sale de la pantalla", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot("1-portada-frases");
  await btn("Empezar").click();
  const answer = async () => {
    await page.locator(".oir-opts button:enabled").first().click();
    const go = page.getByRole("button", { name: /^(Siguiente|Continuar|Terminar|Ver resultado)/ }).filter({ visible: true }).first();
    await go.waitFor();
    await go.click();
  };
  await page.locator(".oir-opts button:enabled").first().waitFor();
  await shot("2-frase");
  await answer();
  await page.locator(".oir-opts button:enabled").first().waitFor();
  await answer();
  const heard = async (n) => { for (let i = 0; i < 40; i++) { const r = must(await db.from("student_answers").select("sense_id").eq("student_id", student).eq("exercise", "frases")); if (r.length >= n) return r.length; await page.waitForTimeout(250); } return 0; };
  check("las dos respuestas se guardan", (await heard(2)) === 2);
  // Salir a mitad y volver con la página cerrada: quedan tres, no cinco.
  await page.close();
  page = await browser.contexts()[0].newPage();
  await page.goto(lab);
  await btn("Empezar").click();
  check("al volver quedan las tres que faltaban", await page.getByText(/3 frases · unos 1 min/).filter({ visible: true }).waitFor({ timeout: 15_000 }).then(() => true, () => false), await screen());
  await btn("Empezar").click();
  // Las falladas vuelven al final como refuerzo: se responde hasta que salga la portada siguiente.
  const review = page.getByRole("heading", { level: 1, name: "Repasar", exact: true });
  for (let i = 0; i < 12; i++) {
    const option = page.locator(".oir-opts button:enabled").first();
    await review.or(option).first().waitFor();
    if (await review.isVisible()) break;
    await answer();
    await page.waitForTimeout(300);
  }
  check("al terminar sigue «Repasar»", await review.isVisible(), await screen());
  await btn("Empezar").waitFor();
  check("con sus 16 palabras", /Hasta 16 palabras/.test(await screen()), await screen());
  await shot("3-portada-repasar");
  await until((r) => r.block === 1);
  const resumeAt = async (active_ms) => {
    must(await db.from("student_classes").update({ block: 1, active_ms }).eq("student_id", student).select("id"));
    await page.close();
    page = await browser.contexts()[0].newPage();
    await page.goto(lab);
    await btn("Seguir la clase").click();
  };
  // 100 s previstos de frases y 260 de tarjetas: con todo contado pasaría de los 320 del repaso, y no debe.
  await resumeAt(360_000);
  check("el rato de las frases no se le cuenta al repaso", await page.getByRole("heading", { level: 1, name: "Repasar", exact: true }).waitFor({ timeout: 15_000 }).then(() => true, () => false), await screen());
  await resumeAt(440_000);
  check("gastado el del repaso, al volver va a lo siguiente", await page.getByRole("heading", { level: 1, name: /Ya las sabes|Palabras nuevas/ }).waitFor({ timeout: 15_000 }).then(() => true, () => false), await screen());
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 500) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
