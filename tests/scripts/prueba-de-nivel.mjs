// «Prueba de nivel» en /lab contra la base de DESARROLLO. Sin IA ni voz al vuelo: el audio es el pregenerado.
// Alumno temporal que se borra. Recorre: sin sesión (saltar y todo «No lo sé»), con sesión una prueba que
// aprueba HSK 1 y se queda en HSK 2, guarda el nivel y comprueba que solo cambia start_level. Toma las capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/prueba-de-nivel.mjs [puerto=3093]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3093"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

// Significado de cada palabra por nivel, para responder bien a propósito.
const meaning = {};
for (const n of [1, 2, 3]) {
  const list = JSON.parse(readFileSync(`contenido/significados-hsk${n}-sin-curar.json`, "utf8")).meanings;
  meaning[n] = new Map(list.map((m) => [m.hanzi, m.meaningEs.trim()]));
}
const hash = (t) => createHash("sha256").update(t, "utf8").digest("hex").slice(0, 16);

const email = `nivel-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
  // Lo que se intentó decir: el mp3 (por su hash) o, si falta, el texto a la voz del navegador.
  await ctx.addInitScript(() => {
    window.__said = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__said.push({ src: this.src }); return play.call(this).catch(() => {}); };
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__said.push({ text: u.text }); u.onend?.(); };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name, scheme = "light", full = false) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, `nivel-${name}.png`), fullPage: full });
    await page.emulateMedia({ colorScheme: "light" });
  };
  const noOverflow = async (where) => check(`${where}: nada se sale a lo ancho`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const where = async () => {
    const m = (await page.locator("header p").first().innerText()).match(/HSK (\d) · RONDA (\d) · (\d) DE 6/);
    return m ? { level: +m[1], round: +m[2], index: +m[3] - 1 } : null;
  };
  const options = () => page.locator("main ul > li > button");

  /** Responde la pregunta en pantalla: bien (buscando la respuesta) o «No lo sé». */
  async function respond(right) {
    const at = await where();
    if (!right) return page.getByRole("button", { name: "No lo sé" }).click();
    const labels = await options().allInnerTexts();
    if (await page.getByRole("heading", { name: "¿Qué significa?" }).count()) {
      const hz = (await page.locator("main p[lang=zh-CN]").first().innerText()).trim();
      const want = meaning[at.level].get(hz);
      const i = labels.findIndex((l) => l.trim() === want);
      if (i < 0) throw new Error(`Sin respuesta para ${hz} (${want}) entre ${labels}`);
      return options().nth(i).click();
    }
    const last = (await page.evaluate(() => window.__said)).at(-1);
    const i = labels.findIndex((l) => (last?.text ? last.text === l.trim() : last?.src.includes(hash(l.trim()))));
    if (i < 0) throw new Error(`No sé qué sonó: ${JSON.stringify(last)} entre ${labels}`);
    return options().nth(i).click();
  }

  // ── Sin sesión ──
  await page.goto(`${base}/lab/prueba-de-nivel`);
  await page.getByRole("heading", { name: "¿Cuánto chino sabes ya?" }).waitFor();
  await noOverflow("entrada");
  await shot("1-entrada-390");
  await shot("1-entrada-390-oscuro", "dark");
  await page.getByRole("button", { name: /No sé nada de chino/ }).click();
  check("saltar la prueba da HSK 1", (await page.getByRole("heading", { name: "Empiezas en HSK 1" }).count()) === 1);
  check("sin sesión ofrece entrar para guardarlo", (await page.getByRole("link", { name: "Entrar para guardarlo" }).count()) === 1);

  await page.goto(`${base}/lab/prueba-de-nivel`);
  await page.getByRole("button", { name: "Empezar" }).click();
  let asked = 0;
  while (await page.getByRole("button", { name: "No lo sé" }).count()) { await respond(false); asked++; if (asked > 40) break; }
  check("todo «No lo sé» corta a las 5 en HSK 1", asked === 5 && (await page.getByRole("heading", { name: "Empiezas en HSK 1" }).count()) === 1, asked);

  // ── Con sesión ──
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/lab/prueba-de-nivel`);
  await page.getByRole("button", { name: "Empezar" }).click();

  // HSK 1 todo bien; HSK 2: 3 de 6 y luego 4 de 6 (7 de 12, se queda).
  const plan = (at) => at.level === 1 || (at.level === 2 && (at.round === 1 ? at.index < 3 : at.index < 4));
  let shotRead = false, shotListen = false, guard = 0;
  const spoken = [];
  while ((await page.getByRole("button", { name: "No lo sé" }).count()) && guard++ < 40) {
    const at = await where();
    const listen = (await page.getByRole("heading", { name: "¿Qué palabra oyes?" }).count()) > 0;
    if (listen) {
      await page.waitForFunction(() => window.__said.length > 0);
      spoken.push((await page.evaluate(() => window.__said)).length);
    }
    await noOverflow(`pregunta HSK ${at.level}.${at.round}.${at.index + 1}`);
    if (!listen && !shotRead && at.level === 2) { await shot("2-leer-390"); await shot("2-leer-390-oscuro", "dark"); shotRead = true; }
    if (listen && !shotListen && at.level === 2) { await shot("3-escuchar-390"); await shot("3-escuchar-390-oscuro", "dark"); shotListen = true; }
    await respond(plan(at));
  }
  check("se juega la segunda ronda de HSK 2 y no llega a HSK 3", guard > 0 && (await page.getByRole("heading", { name: "Empiezas en HSK 2" }).count()) === 1);
  check("cada pregunta de escuchar sonó sola, al aparecer", spoken.length >= 3, spoken);
  check("el resultado dice que HSK 1 lo tiene", (await page.getByText("HSK 1 lo tienes. Sigue HSK 2.").count()) === 1);
  check("lista lo que no supo, con su bandera de reporte", (await page.locator("main ul li").count()) >= 5);
  await noOverflow("resultado");
  await shot("4-resultado-390", "light", true);
  await shot("4-resultado-390-oscuro", "dark", true);

  const before = await db.from("student_answers").select("id", { count: "exact", head: true }).eq("student_id", student);
  await page.getByRole("button", { name: "Empezar en HSK 2" }).click();
  await page.getByRole("status").filter({ hasText: "Guardado" }).waitFor();
  const { data: settings } = await db.from("student_settings").select("start_level").eq("student_id", student).maybeSingle();
  check("guarda start_level = 2", settings?.start_level === 2, settings);
  const after = await db.from("student_answers").select("id", { count: "exact", head: true }).eq("student_id", student);
  const known = await db.from("student_known_flags").select("sense_id", { count: "exact", head: true }).eq("student_id", student);
  check("no guarda respuestas ni marca palabras", before.count === 0 && after.count === 0 && known.count === 0, { before: before.count, after: after.count, known: known.count });
  check("ofrece ir a Clase de hoy", (await page.getByRole("link", { name: "Ir a Clase de hoy" }).count()) === 1);
  await shot("5-guardado-390");

  await page.getByRole("button", { name: "Repetir la prueba" }).click();
  await page.getByRole("heading", { name: "¿Cuánto chino sabes ya?" }).waitFor();
  check("repetir vuelve a la entrada", true);
} finally {
  await browser.close();
  await db.auth.admin.deleteUser(student);
}
console.log(failures.length ? `\n${failures.length} fallo(s)` : "\nTodo bien");
process.exit(failures.length ? 1 : 0);
