// Recorrido de «Mis errores» contra la base de DESARROLLO. Crea un alumno temporal con errores
// sembrados (un par confundido, unos tonos, un punto de gramática y una palabra al oír), entra por
// Practicar, responde toda la tanda, comprueba que el rival sale entre las opciones y que cada
// respuesta quedó en la memoria con una sola sesión, y saca capturas. Al final borra al alumno.
// Uso (con DEV_PORT=<puerto> npm run dev:base-dev en marcha):
//   node --env-file=.env.dev.local tests/scripts/mis-errores.mjs [puerto=3081]
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const port = process.argv[2] ?? "3081";
const base = `http://localhost:${port}/es`;
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const shot = async (page, name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); return page.screenshot({ path: path.join(dir, `mis-errores-${name}.png`), fullPage: true }); };

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  if (!ok) failures.push(name);
};

const email = `mis-errores-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const rows = async () => (await db.from("student_answers").select("*").eq("student_id", student).order("at")).data ?? [];
const browser = await chromium.launch();
try {
  const { data: senses } = await db.from("senses").select("id, pinyin, meaning_es, words!inner(hanzi)").in("words.hanzi", ["买", "卖", "茶", "听", "水", "书", "喝"]);
  const sense = (h) => senses.find((s) => s.words.hanzi === h);
  const id = (h) => sense(h).id;
  const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  const { error: seedError } = await db.from("student_answers").insert([
    ...[4, 3, 2].map((n) => ({ exercise: "elegir", sense_id: id("买"), hit: false, error_kind: "word", chosen_sense: id("卖"), chosen: "卖 mài", expected: "买 mǎi", at: ago(n) })),
    ...[4, 3, 2].map((n) => ({ exercise: "tonos", sense_id: id("茶"), hit: false, error_kind: "tone", chosen: "3", expected: "2", at: ago(n) })),
    { exercise: "gramatica", item: "xiang-yao-1", hit: false, error_kind: "missing_piece", at: ago(1) },
    { exercise: "escuchar", sense_id: id("听"), hit: false, error_kind: "sound", at: ago(1) },
    // «Corregir mi chino»: el primero entra por su punto; «bi» no lo practica Gramática, así que se salta aunque se repita.
    { exercise: "corregir", sense_id: id("水"), item: "zai-lugar", hit: false, error_kind: "order", at: ago(1) },
    ...[4, 3, 2].map((n) => ({ exercise: "corregir", sense_id: id("书"), item: "bi", hit: false, error_kind: "incorrect", at: ago(n) })),
    // Palabras ya respondidas bien: relleno para las opciones.
    ...["水", "书", "喝"].map((h) => ({ exercise: "elegir", sense_id: id(h), hit: true, error_kind: null, at: ago(5) })),
  ].map((r) => ({ item: null, sense_id: null, chosen_sense: null, chosen: null, expected: null, ...r, student_id: student })));
  if (seedError) throw seedError;
  const seeded = (await rows()).length;

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  // Entrada desde Practicar.
  await page.goto(`${base}/estudiante`);
  const cta = page.getByRole("link", { name: /^Practicar mis errores \(\d+\)$/ });
  await cta.waitFor();
  await page.waitForTimeout(500);
  await shot(page, "entrada-practicar-390");
  check("Practicar: nada se sale a 390 px", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const promised = Number((await cta.innerText()).match(/\d+/)?.[0]);
  await cta.click();
  await page.waitForURL(/repaso=errores/);

  const status = page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ });
  const done = page.getByRole("heading", { name: "¡Práctica completada!" });
  const kinds = [];
  let rivalSeen = false;
  let total = 0;
  for (let i = 0; i < 15; i++) {
    await Promise.race([status.waitFor({ state: "detached" }).catch(() => {}), page.waitForTimeout(300)]);
    await page.locator("main").first().waitFor();
    if (await done.count()) break;
    const counter = (await page.locator("header span.tabular-nums").first().innerText()).trim();
    total = Number(counter.split("/")[1]);
    if (await page.locator(".ton-keys").count()) {
      kinds.push("tonos");
      const count = await page.locator(".ton-work .pin-syl").count();
      for (let g = 0; g < count; g++) await page.locator(".ton-keys button").first().click();
      if (count > 1) await page.getByRole("button", { name: "Comprobar" }).click();
    } else if (await page.locator(".hoja textarea").count()) {
      kinds.push("gramatica");
      if (i === 0 || !kinds.slice(0, -1).includes("gramatica")) await shot(page, "gramatica-390");
      await page.getByRole("button", { name: "No sé" }).click();
    } else {
      const options = page.locator("main li button[aria-pressed]");
      await options.first().waitFor();
      const text = (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
      const listen = (await page.getByRole("heading", { level: 1 }).first().innerText()).includes("Qué palabra") || text.includes("Escucha");
      kinds.push(listen ? "escuchar" : "elegir");
      // 买 o 卖 en pantalla: la otra (o su significado) tiene que estar entre las opciones.
      const opts = (await options.allInnerTexts()).join(" | ");
      const pairShown = ["买", "卖"].some((h) => text.includes(h)) || [sense("买").meaning_es, sense("卖").meaning_es].some((m) => text.includes(m));
      if (pairShown && (opts.includes("买") || opts.includes(sense("买").meaning_es)) && (opts.includes("卖") || opts.includes(sense("卖").meaning_es))) {
        if (!rivalSeen) await shot(page, "par-pregunta-390");
        rivalSeen = true;
        await options.first().click();
        await status.waitFor();
        await shot(page, `par-respondida-390-${i}`);
        await status.click();
        continue;
      }
      await options.first().click();
    }
    await status.waitFor();
    await status.click();
  }
  await done.waitFor();
  await page.waitForTimeout(500);
  await shot(page, "final-390");
  check("final: nada se sale a 390 px", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  // El cierre común (D25): un renglón por pregunta, con su ejercicio, y el titular cuenta los grupos.
  const groups = (await page.locator(".fin-sheet h2").allInnerTexts()).map((x) => x.split(" · "));
  const of = (name) => Number(groups.find(([n]) => n === name)?.[1] ?? 0);
  check("final: un renglón por pregunta y su ejercicio", (await page.locator(".fin-row").count()) === total && (await page.locator(".fin-kind").count()) === total, groups);
  check("final: el titular cuenta lo que salió", (await page.locator(".fin-score").innerText()) === `${of("Esta vez te salieron")} de ${total} a la primera`, groups);
  check("final: nada se corta", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.fin-text > *:not(.sr-only)')].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).display === 'inline')));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  await shot(page, "final-1280");
  await page.setViewportSize({ width: 390, height: 844 });
  check("la tanda mezcla ejercicios", new Set(kinds).size >= 3, kinds);
  check("el par confundido sale con su rival entre las opciones", rivalSeen);
  check("un fallo de «Corregir mi chino» trae su punto de gramática, y el que no se practica se salta", kinds.filter((k) => k === "gramatica").length === 2, kinds);
  check("el botón promete las preguntas que hay", promised === total, { promised, total });
  check("el contador cuenta la tanda entera", kinds.length === total, { preguntas: kinds.length, total });

  // La cola envía en segundo plano: se espera a que lleguen.
  let after = [];
  for (let i = 0; i < 30 && after.length < total; i++) { await page.waitForTimeout(300); after = (await rows()).slice(seeded); }
  check("cada respuesta quedó en la memoria", after.length === total, { filas: after.length, total, ejercicios: after.map((r) => r.exercise) });
  check("todas con la misma sesión", new Set(after.map((r) => r.session_id)).size === 1, after.map((r) => r.session_id));

  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.reload();
  await page.waitForTimeout(800);
  await shot(page, "despues-de-la-tanda-oscuro-390");

  // El acceso desde «Lo que te cuesta».
  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => localStorage.setItem("theme", "light"));
  await page.goto(`${base}/estudiante/perfil/diagnostico`);
  const all = page.getByRole("link", { name: "Practicar todo junto" });
  await all.waitFor();
  await page.waitForTimeout(500);
  await shot(page, "diagnostico-390");
  await all.click();
  await page.waitForURL(/repaso=errores/);
  await page.locator("header span.tabular-nums").first().waitFor();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.reload();
  await page.locator("header span.tabular-nums").first().waitFor();
  await page.waitForTimeout(500);
  await shot(page, "pregunta-oscuro-390");
  check("«Practicar todo junto» abre la tanda", true);
} catch (e) {
  console.error(`✗ ${e.message.split("\n")[0]}`);
  failures.push("excepción");
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró con sus respuestas", !gone && (await rows()).length === 0);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
