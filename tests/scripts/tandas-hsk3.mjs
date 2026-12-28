// Orden de estudio de HSK 3 contra la base de DESARROLLO, con un alumno temporal que se borra. Comprueba que los
// números oficiales de la base son los del repo, las tandas 1, 9 y 50 (los dos 得), alguien que ya venía por el
// orden alfabético, que lo vencido siga primero, que los ejercicios abran y que «Clase de hoy» traiga la tanda.
// Uso: node --env-file=.env.dev.local tests/scripts/tandas-hsk3.mjs [puerto=3066] [antes]
// Con «antes» solo captura la portada de la clase, para comparar con el código anterior.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3066"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk3.json", "utf8")).tandas.map((b) => b.palabras);
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, source_order, words(hanzi), senses(pinyin)").eq("standard", "hsk-3.0").eq("level", 3).order("source_order");
if (le) throw le;
const row = new Map(levels.map((r) => [r.source_order, r]));
const wrong = batches.flat().filter((p) => row.get(p.orden)?.words.hanzi !== p.hanzi || !row.get(p.orden)?.sense_id);
check("los números oficiales de la base son los de las tandas", levels.length === 500 && !wrong.length, { filas: levels.length, wrong });
check("cada palabra tiene su propio sentido", new Set(levels.map((r) => r.sense_id)).size === 500, new Set(levels.map((r) => r.sense_id)).size);
check("los dos 得 son sentidos distintos", row.get(583)?.senses.pinyin === "dé" && row.get(587)?.senses.pinyin === "děi", [row.get(583), row.get(587)]);
const id = (p) => row.get(p.orden).sense_id;

const email = `tandas3-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" })).newPage();
  page.setDefaultTimeout(25_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const snap = async (name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); await page.screenshot({ path: path.join(dir, name) }); };
  // «Clase de hoy» desde HSK 3: la portada nombra la tanda y el plan trae sus palabras.
  const when = process.argv[3] === "antes" ? "antes" : "despues";
  await page.goto(`${base}/lab/clase`);
  await page.getByRole("button", { name: /^HSK 3/ }).click();
  await page.getByRole("heading", { name: "Tu clase de hoy" }).waitFor();
  await page.getByText("30 min", { exact: true }).click();
  await page.waitForTimeout(400);
  await snap(`tandas3-clase-390-${when}.png`);
  if (when === "antes") throw new Error("Solo la captura de antes");
  const cover = await page.locator("main").innerText();
  check("la clase nombra la primera tanda", cover.includes("«Mudarse»"), cover.slice(0, 200));
  await page.getByRole("button", { name: "Empezar la clase" }).click();
  await page.getByRole("button", { name: "Empezar", exact: true }).waitFor();
  const { data: cls } = await db.from("student_classes").select("plan").eq("student_id", student).single();
  check("y trae sus diez palabras", cls.plan.newSenses.join() === batches[0].map(id).join(), cls.plan.newSenses);
  const go = (q) => page.goto(`${base}/estudiante?${q}`);
  // Lee las diez fichas de «Estudiar»: palabra y pinyin. Pasarlas las marca como vistas: se limpia en cada caso.
  const read = async (shot) => {
    await go("fuente=hsk-3&n=10&ejercicio=estudiar");
    const out = [];
    for (let i = 1; i <= 10; i++) {
      await page.getByRole("heading", { name: `Conoce la palabra ${i} de 10` }).waitFor({ state: "attached" });
      if (i === 1 && shot) {
        await snap(shot);
      }
      out.push(await page.evaluate(() => { const w = document.querySelector("main p.text-8xl"); return { word: w?.textContent, text: document.querySelector("main")?.innerText ?? "", zh: document.querySelector("main p.font-hanzi.text-2xl")?.textContent ?? "" }; }));
      if (i < 10) await page.getByRole("button", { name: /Siguiente palabra/ }).click();
    }
    return out;
  };
  const known = async (words, due = 5) => {
    // La última ficha todavía se está guardando: puede reaparecer después de borrar. Por eso se espera y va upsert.
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(800);
    await db.from("student_word_state").delete().eq("student_id", student);
    if (!words.length) return;
    const { error: e } = await db.from("student_word_state").upsert(words.map((w) => ({ student_id: student, sense_id: id(w), skill: "recognize", stage: "seen", due_at: new Date(Date.now() + due * 86_400_000).toISOString() })));
    if (e) throw e;
  };
  const words = (list) => list.map((x) => x.word ?? x.hanzi).join();

  for (const n of [1, 9, 50]) {
    await known(batches.slice(0, n - 1).flat());
    const got = await read(n === 1 ? "tandas3-primera-390-despues.png" : undefined);
    check(`toca la tanda ${n}`, words(got) === words(batches[n - 1]), words(got));
    const twin = got.find((x) => x.word === "得");
    if (twin) check(`得 en la tanda ${n} es ${n === 9 ? "děi" : "dé"}`, twin.text.includes(n === 9 ? "děi" : "dé"), twin.text.slice(0, 200));
    for (const x of got) if (x.zh) console.log(`   ${x.word}: ${x.zh}`);
  }
  // Quien ya iba por el orden alfabético (30 palabras) sigue con la primera tanda, sin las que ya vio.
  const alphabetical = levels.slice(0, 30).map((r) => ({ hanzi: r.words.hanzi, orden: r.source_order }));
  await known(alphabetical);
  const had = new Set(alphabetical.map((p) => p.orden));
  check("quien ya venía estudiando no repite lo visto", words(await read()) === words(batches.flat().filter((p) => !had.has(p.orden)).slice(0, 10)));
  await known(batches[49].slice(0, 6), -1);
  await go("fuente=hsk-3&n=10&ejercicio=pinyin");
  await page.getByText(/1 ?\/ ?10/).first().waitFor();
  // En esta pantalla cada carácter va en su línea.
  const first = (await page.locator("main").innerText()).replace(/\s/g, "");
  check("lo vencido sale antes que lo nuevo", batches[49].slice(0, 6).some((p) => first.includes(p.hanzi)), first.slice(0, 200));
  for (const ex of ["completar", "escuchar", "elegir", "pinyin", "sonidos", "ordenar", "frases", "teclear"]) {
    await go(`fuente=hsk-3&n=10&ejercicio=${ex}`);
    check(`${ex} abre`, await page.getByText(/1 ?\/ ?\d+/).first().waitFor({ timeout: 12_000 }).then(() => true, () => false));
  }
  for (const l of [1, 2, 4]) {
    await go(`fuente=hsk-${l}&n=10&ejercicio=estudiar`);
    check(`HSK ${l} sigue abriendo`, await page.getByRole("heading", { name: "Conoce la palabra 1 de 10" }).waitFor({ state: "attached" }).then(() => true, () => false));
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
