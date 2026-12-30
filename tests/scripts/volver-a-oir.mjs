// «Escuchar» en la clase pregunta primero lo que toca volver a oír. Contra la base de DESARROLLO, con un alumno temporal
// que se borra: tiene palabras oídas hace días, falladas, oídas hoy y nunca oídas. Luego responde el bloque y mira que un
// fallo de oído no baje la tarjeta de lectura que ya se ganó sus días.
// Uso: node --env-file=.env.dev.local tests/scripts/volver-a-oir.mjs [puerto=3075] [carpeta de capturas]
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}/es`;
const shots = process.argv[3];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

const rows = must(await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1).order("source_order").limit(30));
const hanziOf = new Map(rows.map((r) => [r.sense_id, r.words.hanzi]));
const ids = rows.map((r) => r.sense_id);
const [fine, late, failed, today, never, known] = [ids.slice(0, 4), ids.slice(4, 6), ids.slice(6, 7), ids.slice(7, 10), ids.slice(10, 12), ids.slice(12, 20)];
const email = `oido-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_settings").insert({ student_id: student, start_level: 1 }).select("student_id"));
  must(await db.from("student_word_state").insert(ids.slice(0, 20).map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: known.includes(sense_id) ? "mastered" : "seen", interval_days: known.includes(sense_id) ? 16 : 0, due_at: ago(-5), updated_at: ago(8 + i) }))).select("sense_id"));
  const heard = (sense_id, days, hit = true, exercise = "escuchar") => ({ student_id: student, sense_id, exercise, hit, error_kind: hit ? null : "word", at: ago(days) });
  must(await db.from("student_answers").insert([
    ...fine.flatMap((id) => [heard(id, 6), heard(id, 4), heard(id, 2)]), // tres días seguidos: hasta dentro de 8 no toca
    ...late.flatMap((id) => [heard(id, 12), heard(id, 9, true, "frases")]), // dos días: tocaba hace seis
    ...failed.flatMap((id) => [heard(id, 5), heard(id, 2, false)]),
    ...today.map((id) => heard(id, 0)),
    // Diez que no supo en otra clase: hoy se enseñan esas, sin preguntar, y el plan sale completo.
    ...ids.slice(20).map((id) => ({ ...heard(id, 1, false, "comprobar"), error_kind: "gave_up" })),
  ]).select("id"));

  page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const stored = async () => must(await db.from("student_classes").select("*").eq("student_id", student).single());
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(base);
  await page.locator("section[aria-labelledby=today-title]").getByText("30 min", { exact: true }).click();
  await btn("Empezar la clase").click();
  await page.waitForURL(/\/estudiante\/clase$/);
  const cls = await stored();
  const at = cls.plan.blocks.findIndex((b) => b.kind === "escuchar");
  // Lo que toca oír se reparte entre las frases que abren la clase y «Escuchar».
  const opening = cls.plan.blocks.find((b) => b.kind === "frases");
  const block = { senses: [...opening.senses, ...cls.plan.blocks[at].senses] };
  const names = (list) => list.map((id) => hanziOf.get(id) ?? id);
  const got = new Set(block.senses);
  check("trae diez y no repite ninguna", block.senses.length === 10 && got.size === 10, block.senses.length);
  check("empieza por las vencidas y las nunca oídas, alternadas", late.includes(block.senses[0]) && block.senses[1] === never[0] && late.includes(block.senses[2]) && block.senses[3] === never[1] && block.senses[4] === failed[0], names(block.senses));
  check("lo que domina leyendo pero nunca oyó también entra, después", block.senses.slice(5).every((id) => known.includes(id)), names(block.senses));
  check("lo oído hoy y lo que aún no toca se quedan fuera", ![...fine, ...today].some((id) => got.has(id)), names(block.senses));
  check("las diez nuevas se usan igual en Completar", cls.plan.blocks.find((b) => b.kind === "completar").senses.every((id) => cls.plan.newSenses.includes(id)));

  // Aquí se prueba «Escuchar» con las diez.
  const blocks = cls.plan.blocks.map((b, i) => (i === at ? { ...b, senses: block.senses, size: 10 } : b));
  must(await db.from("student_classes").update({ block: at, plan: { ...cls.plan, blocks } }).eq("id", cls.id).select("id"));
  await page.goto(`${base}/estudiante/clase`);
  await page.getByText("Palabras que ya viste y toca volver a oír.").waitFor();
  check("la portada del bloque dice por qué", true);
  if (shots) await page.waitForTimeout(400).then(() => page.screenshot({ path: path.join(shots, "volver-a-oir-portada-390.png") }));
  await page.waitForFunction(() => [...document.querySelectorAll("main button")].some((b) => b.textContent === "Empezar" && !b.disabled));
  await btn("Empezar").click();
  await page.waitForFunction(() => document.querySelectorAll(".cua-opt").length >= 3);
  check("el ejercicio abre con sus opciones", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (shots) await page.waitForTimeout(400).then(() => page.screenshot({ path: path.join(shots, "volver-a-oir-pregunta-390.png") }));

  // Siempre la primera opción: falla más o menos dos de cada tres.
  for (let i = 0; i < 10; i++) {
    await page.locator(".cua-opt").first().click();
    await page.locator(".cua-opt[data-state=right]").first().waitFor();
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    if (i < 9) await page.waitForFunction(() => !document.querySelector(".cua-opt[data-state=right]"));
  }
  let answers = [], misses = [];
  for (let i = 0; i < 40 && (answers.length < 10 || misses.length < answers.filter((a) => !a.hit).length); i++) {
    await page.waitForTimeout(250);
    answers = must(await db.from("student_answers").select("sense_id, hit").eq("class_id", cls.id).eq("exercise", "escuchar"));
    misses = must(await db.from("student_events").select("sense_id").eq("student_id", student).eq("outcome", "wrong"));
  }
  await page.waitForTimeout(1500);
  const wrong = answers.filter((a) => !a.hit).map((a) => a.sense_id);
  check("las diez respuestas y sus fallos quedan guardados", answers.length === 10 && misses.length === wrong.length, [answers.length, misses.length, wrong.length]);
  const states = new Map(must(await db.from("student_word_state").select("sense_id, stage, interval_days").eq("student_id", student)).map((s) => [s.sense_id, s]));
  const [earned, starting] = [wrong.filter((id) => known.includes(id)), wrong.filter((id) => !known.includes(id))];
  check(`lo que ya lee bien (${earned.length} falladas de oído) conserva sus días`, earned.length > 0 && earned.every((id) => states.get(id).stage === "mastered" && Number(states.get(id).interval_days) === 16), earned.map((id) => states.get(id)));
  check(`lo que apenas empieza (${starting.length} falladas) vuelve pronto`, starting.length > 0 && starting.every((id) => states.get(id).stage === "fragile"), starting.map((id) => states.get(id)));
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
