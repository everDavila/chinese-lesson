// «Ordenar» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: diez frases de una tanda de HSK 2,
// pocas de tres piezas, el porqué cuando la nota habla de lo que falló, y cada respuesta guardada con el orden puesto.
// Uso: node --env-file=.env.dev.local tests/scripts/ordenar-con-sesion.mjs [puerto=3096] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const batches = (level) => JSON.parse(readFileSync(`contenido/tandas-hsk${level}.json`, "utf8")).tandas.map((b) => b.palabras.map((w) => w.hanzi ?? w));
const SEEN = [...batches(1), ...batches(2).slice(0, 3)].flat();
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").in("level", [1, 2]);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `ordenar-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { error: se } = await db.from("student_word_state").insert([...new Set(SEEN.map((h) => senseOf.get(h)).filter(Boolean))].map((sense) => ({ student_id: student, sense_id: sense, skill: "recognize", stage: "seen", due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() })));
  if (se) throw se;
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante?fuente=hsk-2&n=10&ejercicio=ordenar`);
  const rows = [];
  const total = Number((await page.getByText(/^1 \/ \d+$/).textContent()).split("/")[1]);
  for (let i = 0; i < total; i++) {
    await page.locator(".ord-tile").first().waitFor();
    // En las pares, tal como están (barajadas: falla salvo que valga ese orden); en las impares, igual pero al revés.
    const order = (await page.locator(".ord-tile .ord-zh").allTextContents());
    if (i % 2) order.reverse();
    for (const w of order) await page.getByRole("button", { name: `Poner ${w}`, exact: true }).click();
    await page.getByRole("button", { name: "Comprobar" }).click();
    const hit = (await page.getByRole("status").textContent()).includes("¡Bien!");
    rows.push({ put: order.join(" "), hit, zh: (await page.locator("[data-ord-answer] .ord-zh").allTextContents()).join(" "), why: await page.locator(".ord-why").textContent() });
    if (out && i === 1) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/ordenar-sesion-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
    console.log(`   ${hit ? "bien" : "mal "} ${rows[i].zh} | ${rows[i].why}`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("casi toda la tanda tiene frase", total >= 8, total);
  check("la mayoría de las frases pasa de tres piezas", rows.filter((r) => r.zh.split(" ").length > 3).length > total / 2, rows.map((r) => r.zh));
  check("cada fallo dice algo", rows.every((r) => r.why.trim()), rows);
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < total; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit").eq("student_id", student).eq("exercise", "ordenar")).data ?? [];
  }
  check("quedan guardadas todas las respuestas", saved.length === total, saved.length);
  check("se guarda si acertó o no", saved.filter((r) => r.hit).length === rows.filter((r) => r.hit).length, saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
