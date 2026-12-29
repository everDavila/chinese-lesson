// Recorrido de la memoria de respuestas y «Lo que te cuesta», contra la base de DESARROLLO.
// Crea un alumno temporal, responde una pregunta de cada ejercicio, comprueba lo que quedó en
// student_answers y que las cifras de antes no se movieron, y saca capturas. Al final borra al alumno.
// Uso (con DEV_PORT=<puerto> npm run dev:base-dev en marcha):
//   node --env-file=.env.dev.local tests/scripts/memoria-respuestas.mjs [puerto=3061]
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const port = process.argv[2] ?? "3061";
const base = `http://localhost:${port}/es`;
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  if (!ok) failures.push(name);
};

const email = `memoria-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const rows = async () => (await db.from("student_answers").select("*").eq("student_id", student).order("at")).data ?? [];
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  const diag = async (name, theme = "light") => {
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate((t) => localStorage.setItem("theme", t), theme);
    await page.goto(`${base}/estudiante/perfil/diagnostico`);
    await page.getByRole("heading", { name: "Lo que te cuesta" }).waitFor();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(dir, `memoria-${name}.png`), fullPage: true });
    check(`${name}: nada se sale a 390 px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  await diag("sin-datos-390");

  const status = page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ });
  const PLAY = {
    escuchar: () => page.locator("main li button[aria-pressed]").first().click(),
    elegir: () => page.locator("main li button[aria-pressed]").first().click(),
    completar: () => page.locator("main li button[aria-pressed]").first().click(),
    sonidos: () => page.locator("main li button[lang]").first().click(),
    pinyin: async () => { await page.locator("#pinyin-answer").fill("xo1"); await page.locator("#pinyin-answer").press("Enter"); },
    tonos: async () => {
      const count = await page.locator(".ton-work .pin-syl").count();
      for (let i = 0; i < count; i++) await page.locator(".ton-keys button").first().click();
      if (count > 1) await page.getByRole("button", { name: "Comprobar" }).click();
    },
    frases: () => page.locator("main li button[aria-pressed]").first().click(),
    teclear: async () => { await page.locator("#type-word-answer").fill("xo"); await page.locator("#type-word-answer").press("Enter"); await page.locator("p.tec-line").waitFor(); while (await page.locator(".tec-chars button").count()) await page.locator(".tec-chars button").first().click(); },
    ordenar: async () => {
      const ok = page.getByRole("button", { name: "Comprobar" });
      for (let i = 0; i < 10 && !(await ok.isEnabled()); i++) await page.getByRole("button", { name: /^(Poner|Colocar|Añadir)/ }).first().click();
      await ok.click();
    },
    gramatica: () => page.getByRole("button", { name: "No sé" }).click(),
  };
  const seen = {};
  for (const [exercise, play] of Object.entries(PLAY)) {
    const before = (await rows()).length;
    try {
      await page.goto(`${base}/estudiante?fuente=hsk-1&n=10&ejercicio=${exercise}`);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(400);
      await play();
      await status.waitFor({ timeout: 8_000 });
    } catch (e) {
      check(`${exercise}: se pudo responder`, false, e.message.split("\n")[0]);
      await page.screenshot({ path: path.join(process.env.TEMP ?? ".", `memoria-falla-${exercise}.png`) });
      continue;
    }
    const right = /¡Bien!|Bien leído/.test(await page.locator("body").innerText());
    let list = await rows();
    for (let i = 0; i < 20 && list.length === before; i++) { await page.waitForTimeout(300); list = await rows(); }
    const r = list.at(-1);
    seen[exercise] = r;
    check(`${exercise}: guarda una respuesta, con el resultado que vio el alumno`, list.length === before + 1 && r.exercise === exercise && r.hit === right, { antes: before, despues: list.length, vio: right, fila: r });
    if (r) console.log(`   ${r.hit ? "acierto" : r.error_kind} · ${r.chosen ?? "—"} / ${r.expected ?? "—"} · ${r.ms_total ?? "—"} ms`);
  }
  const { data: events } = await db.from("student_events").select("outcome, sense_id").eq("student_id", student);
  const misses = Object.entries(seen).filter(([k, r]) => r && !r.hit && !["tonos", "gramatica"].includes(k)).length;
  check("student_events sigue igual: solo los fallos, ningún acierto", events.length === misses && events.every((e) => e.outcome === "wrong"), { eventos: events.length, fallos: misses });
  await diag("pocos-datos-390");

  // Días distintos: se siembran como si el alumno hubiera practicado antes.
  const { data: senses } = await db.from("senses").select("id, pinyin, words!inner(hanzi)").in("words.hanzi", ["买", "卖", "便宜"]);
  const id = (h) => senses.find((s) => s.words.hanzi === h).id;
  const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();
  const { error: seedError } = await db.from("student_answers").insert([
    ...[4, 3, 2].map((n) => ({ exercise: "escuchar", sense_id: id("买"), hit: false, error_kind: "tone", chosen_sense: id("卖"), chosen: "卖 mài", expected: "买 mǎi", at: ago(n) })),
    ...[5, 1].map((n) => ({ exercise: "elegir", sense_id: id("卖"), hit: true, error_kind: null, at: ago(n) })),
    ...[4, 3, 1].map((n) => ({ exercise: "gramatica", item: `mei-${(n % 2) + 1}`, hit: false, error_kind: "incorrect", at: ago(n) })),
    ...[4, 3, 2, 1].map((n) => ({ exercise: "tonos", sense_id: id("便宜"), hit: false, error_kind: "tone", chosen: "3-5", expected: "2-5", at: ago(n) })),
    ...[6, 3, 1].map((n) => ({ exercise: "pinyin", sense_id: id("便宜"), hit: false, error_kind: "syllable", chosen: "bianyi", expected: "piányi", at: ago(n) })),
  ].map((r) => ({ item: null, sense_id: null, chosen_sense: null, chosen: null, expected: null, ...r, student_id: student })));
  if (seedError) throw seedError;
  await diag("con-patrones-390");
  const section = page.locator("section[aria-labelledby=diag-struggles]");
  const text = (await section.innerText()).replace(/\s+/g, " ");
  check("dice el par, los tonos, la gramática y la palabra", ["买 y 卖", "solo cambia el tono", "Tono 2 y tono 3", "lo que no pasó", "便宜"].every((s) => text.includes(s)) || ["卖 y 买", "Tono 2 y tono 3", "lo que no pasó", "便宜"].every((s) => text.includes(s)), text);
  await diag("con-patrones-390-oscuro", "dark");
  await section.getByRole("link", { name: "Practicar esto" }).first().click();
  await page.waitForURL(/repaso=estas/);
  await page.locator("main").first().waitFor();
  check("«Practicar esto» abre una práctica con esas palabras", !(await page.getByText(/no es válida|no existe/i).count()), page.url());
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
