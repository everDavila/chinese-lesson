// «Completar» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: cuatro opciones por pregunta,
// las que no son de la tanda ya se habían visto, no se pregunta por ellas y cada fallo queda guardado con la palabra elegida.
// Uso: node --env-file=.env.dev.local --experimental-strip-types tests/scripts/completar-con-sesion.mjs [puerto=3096] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { wordClasses } from "../../src/lib/cloze.ts";

const [port = "3096", out] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras.map((w) => w.hanzi ?? w));
const [SEEN, BATCH] = [batches.slice(0, 12).flat(), batches[12]];
const types = new Map(JSON.parse(readFileSync("contenido/hsk3-level1.json", "utf8")).words.map((w) => [w.hanzi, wordClasses(w.partOfSpeech)]));
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `completar-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { error: se } = await db.from("student_word_state").insert([...new Set(SEEN)].map((h) => ({ student_id: student, sense_id: senseOf.get(h), skill: "recognize", stage: "seen", due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() })));
  if (se) throw se;
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante?fuente=hsk-1&n=10&ejercicio=completar`);
  const [asked, extra, same] = [[], new Set(), []];
  for (let i = 0; i < 10; i++) {
    await page.locator(".com-gap:not([data-done])").first().waitFor();
    const options = await page.locator(".cua-hanzi").allTextContents();
    if (options.length !== 4) check("cuatro opciones", false, options);
    await page.locator(".cua-opt").first().click();
    const right = await page.locator(".cua-opt[data-state=right] .cua-hanzi").textContent();
    if ((await page.locator(".com-word").textContent()) !== right) check("la correcta queda en la frase", false, right);
    if (out && i === 1) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/completar-sesion-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
    asked.push(right);
    const wrong = options.filter((o) => o !== right);
    wrong.filter((o) => !BATCH.includes(o)).forEach((o) => extra.add(o));
    same.push(wrong.every((o) => types.get(o)?.some((t) => types.get(right)?.includes(t))));
    console.log(`   ${right} · ${wrong.join(" ")}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("pregunta solo por las diez de la tanda", [...asked].sort().join() === [...BATCH].sort().join(), { asked, BATCH });
  check("las opciones añadidas ya se habían visto", extra.size > 0 && [...extra].every((h) => SEEN.includes(h)), [...extra]);
  check("al menos ocho de diez tienen todas las opciones del mismo tipo", same.filter(Boolean).length >= 8, same);
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < 10; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, chosen_sense").eq("student_id", student).eq("exercise", "completar")).data ?? [];
  }
  check("quedan guardadas las diez respuestas", saved.length === 10, saved.length);
  check("cada fallo guarda la palabra elegida", saved.some((r) => !r.hit) && saved.filter((r) => !r.hit).every((r) => r.chosen_sense), saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
