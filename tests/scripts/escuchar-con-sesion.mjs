// «Escuchar» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: las opciones salen también de
// lo que ya vio, suenan parecido, no se pregunta por ellas y el fallo queda guardado con la palabra elegida.
// Uso: node --env-file=.env.dev.local --experimental-strip-types tests/scripts/escuchar-con-sesion.mjs [puerto=3096]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { ALIKE, likeness } from "../../src/lib/sound-likeness.ts";

const base = `http://localhost:${process.argv[2] ?? "3096"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras);
const [SEEN, BATCH] = [batches.slice(0, 12).flat(), batches[12]];
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, senses(pinyin), words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const pinyinOf = new Map(levels.map((r) => [r.words.hanzi, r.senses.pinyin]));
const email = `escuchar-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { error: se } = await db.from("student_word_state").insert(SEEN.map((h) => ({ student_id: student, sense_id: senseOf.get(h), skill: "recognize", stage: "seen", due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() })));
  if (se) throw se;
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante?fuente=hsk-1&n=10&ejercicio=escuchar`);
  const [asked, extra, alike] = [[], new Set(), []];
  for (let i = 0; i < 10; i++) {
    await page.locator(".oir-drop").waitFor();
    const options = await page.locator(".oir-hanzi").allTextContents();
    await page.locator(".cua-opt").first().click();
    const right = await page.locator(".cua-opt[data-state=right] .oir-hanzi").textContent();
    asked.push(right);
    const wrong = options.filter((o) => o !== right);
    wrong.filter((o) => !BATCH.includes(o)).forEach((o) => extra.add(o));
    alike.push(Math.max(...wrong.map((o) => likeness(pinyinOf.get(right), pinyinOf.get(o)))) >= ALIKE);
    console.log(`   ${right} ${pinyinOf.get(right)} · ${wrong.map((o) => `${o} ${pinyinOf.get(o)}`).join(" · ")}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("pregunta solo por las diez de la tanda", [...asked].sort().join() === [...BATCH].sort().join(), asked);
  check("las opciones añadidas ya se habían visto", extra.size > 0 && [...extra].every((h) => SEEN.includes(h)), [...extra]);
  check("al menos siete de diez tienen una opción que suena parecido", alike.filter(Boolean).length >= 7, alike);
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < 10; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, error_kind, chosen_sense").eq("student_id", student).eq("exercise", "escuchar")).data ?? [];
  }
  check("quedan guardadas las diez respuestas", saved.length === 10, saved.length);
  check("cada fallo guarda la palabra elegida", saved.filter((r) => !r.hit).every((r) => r.chosen_sense && ["sound", "tone"].includes(r.error_kind)), saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
