// Orden de estudio de HSK 1 y elección de frases, contra la base de DESARROLLO. Alumno temporal que se borra.
// Comprueba la primera tanda y la octava (con las siete anteriores ya vistas), que los repasos sigan primero,
// que los ejercicios abran, y muestra qué frase salía antes (la primera de la base).
// Uso: node --env-file=.env.dev.local tests/scripts/tandas-hsk1.mjs [puerto=3062]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const port = process.argv[2] ?? "3062";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras);
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const idOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `tandas-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const open = async (p) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(25_000);
    page.on("pageerror", (e) => check("sin errores de página", false, e.message));
    await page.goto(`http://localhost:${p}/es/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    return { page, go: (q) => page.goto(`http://localhost:${p}/es/estudiante?${q}`) };
  };
  // Lee cada ficha de «Estudiar» sin terminar: palabra y su primera frase.
  const read = async ({ page, go }, q) => {
    await go(q);
    const out = [];
    for (let i = 1; i <= 10; i++) {
      await page.getByRole("heading", { name: `Conoce la palabra ${i} de 10` }).waitFor({ state: "attached" });
      out.push(await page.evaluate(() => ({ word: document.querySelector("main p.text-8xl")?.textContent, zh: document.querySelector("main p.font-hanzi.text-2xl")?.textContent ?? "" })));
      if (i < 10) await page.getByRole("button", { name: /Siguiente palabra/ }).click();
    }
    return out;
  };
  const shot = async (page, name) => {
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: path.join(dir, name) });
  };
  const now = await open(port);
  // Pasar fichas marca las palabras como vistas, así que esto se borra antes de seguir.
  const reset = () => db.from("student_word_state").delete().eq("student_id", student);
  const first = await read(now, "fuente=hsk-1&n=10&ejercicio=estudiar");
  check("la primera tanda es la de presentarse", first.map((x) => x.word).join() === batches[0].join(), first.map((x) => x.word));
  await now.go("fuente=hsk-2&n=10&ejercicio=elegir");
  await now.page.locator("main li button").first().waitFor();
  check("HSK 2 sigue abriendo", true);
  await reset();

  const seen = batches.slice(0, 7).flat();
  const state = (id, due) => ({ student_id: student, sense_id: id, skill: "recognize", stage: "seen", due_at: new Date(Date.now() + due * 86_400_000).toISOString() });
  const seed = async () => { const { error: e } = await db.from("student_word_state").insert(seen.map((h) => state(idOf.get(h), 5))); if (e) throw e; };
  await seed();
  const eighth = await read(now, "fuente=hsk-1&n=10&ejercicio=estudiar");
  check("con siete tandas vistas toca la octava (读, 大学…)", eighth.map((x) => x.word).join() === batches[7].join(), eighth.map((x) => x.word));
  const { data: stored } = await db.from("sentences").select("sense_id, zh").in("sense_id", batches[7].map((h) => idOf.get(h))).order("position");
  const old = batches[7].map((h) => stored.find((r) => r.sense_id === idOf.get(h)));
  for (const [i, x] of eighth.entries()) console.log(`   ${x.word}: ${x.zh}${old[i] && old[i].zh !== x.zh ? `   (antes: ${old[i].zh})` : ""}`);

  await reset();
  await seed();
  const due = [idOf.get("我"), idOf.get("书")];
  await db.from("student_word_state").upsert(due.map((id, i) => state(id, -2 + i)), { onConflict: "student_id,sense_id,skill" });
  await now.go("fuente=hsk-1&n=10&ejercicio=elegir");
  await now.page.locator("main li button").first().waitFor();
  const prompt = await now.page.locator("main").innerText();
  check("lo vencido sale antes que lo nuevo", /我|yo/.test(prompt), prompt.slice(0, 200));
  for (const ex of ["tarjeta", "completar", "escuchar", "pinyin", "sonidos", "ordenar", "frases", "teclear"]) {
    await now.go(`fuente=hsk-1&n=10&ejercicio=${ex}`);
    const ok = await now.page.getByText(/[12] ?\/ ?\d+/).first().waitFor({ timeout: 12_000 }).then(() => true, () => false);
    check(`${ex} abre`, ok);
  }
  const ids = batches[7].map((h) => idOf.get(h)).join(",");
  const target = `repaso=estas&palabras=${ids}&ejercicio=ordenar`;
  await now.go(target);
  await now.page.locator("main button").first().waitFor();
  await now.page.waitForTimeout(500);
  await shot(now.page, "tandas-ordenar-390-despues.png");
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
