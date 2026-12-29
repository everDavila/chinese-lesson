// «¿Cómo se lee?» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: las opciones en hanzi salen
// de la tanda o de lo que ya vio, las lecturas van en dos parejas y el fallo queda guardado con su tipo (tono o sonido).
// Uso: node --env-file=.env.dev.local --experimental-strip-types tests/scripts/sonidos-con-sesion.mjs [puerto=3096] [nivel=1] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3096"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const level = Number(process.argv[3] ?? 1);
const out = process.argv[4];
const batchesOf = (n) => JSON.parse(readFileSync(`contenido/tandas-hsk${n}.json`, "utf8")).tandas.map((b) => b.palabras.map((w) => w.hanzi ?? w));
const batches = batchesOf(level);
const at = level === 1 ? 12 : 11;
const [SEEN, BATCH] = [[...(level === 1 ? [] : batchesOf(1).flat()), ...batches.slice(0, at).flat()], batches[at]];
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").lte("level", level).order("level", { ascending: false });
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `sonidos-${crypto.randomUUID()}@example.com`;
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
  await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=10&ejercicio=sonidos`);
  const plain = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s/g, "").toLowerCase();
  const [asked, extra] = [new Set(), new Set()];
  const kinds = { hanzi: 0, pinyin: 0 };
  let [misses, helped] = [0, 0];
  for (let i = 0; i < 10; i++) {
    await page.locator(".lee-before:not([inert])").waitFor();
    const readings = await page.locator(".lee-o").allTextContents();
    const hanzi = await page.locator(".cua-opt .cua-hanzi").allTextContents();
    kinds[readings.length ? "pinyin" : "hanzi"]++;
    const options = readings.length ? readings : hanzi;
    check(`pregunta ${i + 1}: cuatro opciones distintas`, new Set(options).size === 4, options);
    if (readings.length) {
      const pairs = Object.values(Object.groupBy(readings, plain)).map((g) => g.length).sort().join();
      check(`pregunta ${i + 1}: ninguna pareja sola`, pairs !== "1,1,2", readings);
    }
    await page.locator(".cua-opt").nth(i % 4).click();
    await page.getByRole("status").waitFor();
    const word = (await page.locator(".lee-after .cua-cell").allTextContents()).join("");
    asked.add(word);
    if (!readings.length) hanzi.filter((h) => h !== word && !BATCH.includes(h)).forEach((h) => extra.add(h));
    const said = await page.getByRole("status").innerText();
    if (!said.includes("¡Bien!")) { misses++; if (/Cambia/.test(said)) helped++; }
    console.log(`   ${word} · ${options.join(" · ")} → ${said.split("\n")[0]}`);
    if (out && i < 3) await page.screenshot({ path: `${out}/sesion-${level}-${i + 1}.png`, style: "nextjs-portal { display: none }" });
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("pregunta por diez palabras distintas", asked.size === 10, [...asked]);
  check("salen las dos direcciones", kinds.hanzi > 0 && kinds.pinyin > 0, kinds);
  check("las opciones añadidas ya se habían visto", extra.size > 0 && [...extra].every((h) => SEEN.includes(h)), [...extra]);
  check("algún fallo dice qué cambia", helped > 0, { misses, helped });
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < 10; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, error_kind, chosen_sense").eq("student_id", student).eq("exercise", "sonidos")).data ?? [];
  }
  check("quedan guardadas las diez respuestas", saved.length === 10, saved.length);
  check("cada fallo guarda su tipo", saved.filter((r) => !r.hit).length === misses && saved.filter((r) => !r.hit).every((r) => ["sound", "tone"].includes(r.error_kind)), saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
