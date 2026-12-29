// «Parejas» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: diez palabras de HSK 1 y cinco de
// HSK 2, unas bien, otras con un fallo y otras con pista. Comprueba qué se guarda y que la que sobra nunca se guarda.
// Uso: node --env-file=.env.dev.local tests/scripts/parejas-con-sesion.mjs [puerto=3096] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, senses(meaning_es), words(hanzi)").eq("standard", "hsk-3.0").in("level", [1, 2]);
if (le) throw le;
const mainOf = (m) => m.split(/[;；]/)[0].trim().replace(/ \(.+\)$/, "");
const email = `parejas-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const rows = [];
  const spares = [];
  const note = page.locator(".par-note");
  const free = page.locator("button.par-zh:enabled");
  const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
  for (const [level, n] of [[1, 10], [2, 5]]) {
    await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=${n}&ejercicio=emparejar`);
    await free.first().waitFor();
    await page.waitForLoadState("networkidle").catch(() => {});
    for (let round = 0; !(await page.getByRole("heading", { name: "¡Práctica completada!" }).count()); round++) {
      const pairs = await free.count();
      check(`HSK ${level}, ronda ${round + 1}: ${pairs} palabras y un significado más`, (await page.locator("button.par-es").count()) === pairs + 1);
      if (out && round === 0) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/parejas-sesion-${level}-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
      for (let i = 0; i < pairs; i++) {
        const hanzi = await free.first().locator("b").innerText();
        const senses = levels.filter((l) => l.words.hanzi === hanzi);
        const shown = await page.locator("button.par-es:enabled b").allInnerTexts();
        const good = shown.findIndex((t) => senses.some((l) => mainOf(l.senses.meaning_es) === t));
        const want = ["bien", "fallo", "pista"][i % 3];
        await free.first().click();
        if (want === "fallo") {
          await page.locator("button.par-es:enabled").nth(good ? 0 : 1).click();
          await note.getByText("Prueba con otro.").waitFor();
        }
        if (want === "pista") await page.getByRole("button", { name: "Pista" }).click();
        await page.locator("button.par-es:enabled").nth(good).click();
        const said = (await note.innerText()).replace(/\s+/g, " ").slice(0, 70);
        rows.push({ hanzi, want, senses: senses.map((l) => l.sense_id), sentence: (await note.locator("section").count()) === 1 });
        console.log(`   ${want.padEnd(5)} ${hanzi} = ${shown[good]} | ${said}`);
      }
      spares.push(await page.locator("li[data-spare] .par-zh b").innerText());
      await next.click();
    }
  }
  console.log(`   sobraban: ${spares.join(" ")}`);
  check("al acertar sale la oración en todas", rows.every((r) => r.sentence), rows.filter((r) => !r.sentence));
  const kept = rows.filter((r) => r.want !== "pista");
  let saved = [];
  for (let k = 0; k < 40 && saved.length < kept.length; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, sense_id").eq("student_id", student).eq("exercise", "emparejar")).data ?? [];
  }
  check("se guardan las acertadas y las falladas, no las de pista", saved.length === kept.length, [saved.length, kept.length]);
  check("cada una con su resultado, y la que sobra nunca", kept.every((r) => saved.some((a) => r.senses.includes(a.sense_id) && a.hit === (r.want === "bien"))), saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
