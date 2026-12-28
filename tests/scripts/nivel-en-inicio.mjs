// La prueba de nivel desde «¿Por dónde empezamos?», contra la base de DESARROLLO y con un alumno temporal que se
// borra: entrar, salir, hacerla, aceptar el nivel, volver a Inicio con la clase armada y repetirla al cambiar de nivel.
// Va contra un build (next start con las variables de .env.dev.local), como clase-en-inicio.mjs.
// Uso: node --env-file=.env.dev.local tests/scripts/nivel-en-inicio.mjs [puerto=3074] [light|dark] [ancho=390]
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3074"}/es`;
const theme = process.argv[3] ?? "light";
const width = Number(process.argv[4] ?? 390);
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

const meaning = {};
for (const n of [1, 2, 3]) meaning[n] = new Map(JSON.parse(readFileSync(`contenido/significados-hsk${n}-sin-curar.json`, "utf8")).meanings.map((m) => [m.hanzi, m.meaningEs.trim()]));
const hash = (t) => createHash("sha256").update(t, "utf8").digest("hex").slice(0, 16);
const email = `nivel-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
let page;
try {
  const ctx = await browser.newContext({ viewport: { width, height: width > 700 ? 900 : 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: theme });
  await ctx.addInitScript(() => {
    window.__said = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__said.push({ src: this.src }); return play.call(this).catch(() => {}); };
    if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.__said.push({ text: u.text }); u.onend?.(); };
  });
  page = await ctx.newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); await page.waitForTimeout(350); await page.screenshot({ path: path.join(dir, `nivel-inicio-${name}-${width}${theme === "dark" ? "-oscuro" : ""}.png`) }); };
  const fits = async (where) => check(`${where}: nada se sale de la pantalla`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const home = () => page.waitForURL((u) => /\/es\/?$/.test(u.pathname));
  const level = async () => (await db.from("student_settings").select("start_level").eq("student_id", student).maybeSingle()).data?.start_level ?? null;
  // Next deja oculta la pantalla anterior: solo cuenta la que se ve.
  const view = page.locator("main").filter({ visible: true });
  const entry = page.getByRole("link", { name: /^No sé mi nivel/ });
  const start = page.getByRole("button", { name: "Empezar", exact: true });
  const unsure = page.getByRole("button", { name: "No lo sé" });

  await page.goto(`${base}/estudiante/prueba-de-nivel`);
  check("sin sesión pide entrar", await page.waitForURL(/\/login/).then(() => true, () => false));
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await page.goto(base);
  await entry.waitFor();
  await fits("Inicio");
  await shot("entrada");
  await entry.click();
  await page.getByRole("heading", { name: "¿Cuánto chino sabes ya?" }).waitFor();
  await fits("la portada");
  check("sin barra inferior ni franja de laboratorio", (await page.getByRole("link", { name: "Juegos" }).filter({ visible: true }).count()) === (width > 1000 ? 1 : 0) && !(await view.innerText()).toLowerCase().includes("piloto"));
  await shot("portada");
  await page.getByRole("link", { name: "Salir" }).click();
  await home();
  check("salir no guarda nada", (await level()) === null);

  // HSK 1 entero bien; en HSK 2, nada.
  await entry.click();
  await start.click();
  let asked = 0;
  while ((await unsure.count()) && asked++ < 40) {
    const at = +(await page.locator("header p").filter({ hasText: "RONDA", visible: true }).innerText()).match(/HSK (\d)/)[1];
    if (at > 1) { if (at === 2 && asked < 12) await shot("pregunta"); await unsure.click(); continue; }
    const options = view.locator("ul > li > button");
    const labels = (await options.allInnerTexts()).map((l) => l.trim());
    let i;
    if (await page.getByRole("heading", { name: "¿Qué significa?" }).count()) i = labels.indexOf(meaning[at].get((await view.locator("p[lang=zh-CN]").first().innerText()).trim()));
    else {
      await page.waitForFunction(() => window.__said.length > 0);
      const last = (await page.evaluate(() => window.__said)).at(-1);
      i = labels.findIndex((l) => (last.text ? last.text === l : last.src.includes(hash(l))));
    }
    if (i < 0) throw new Error(`Sin respuesta entre ${labels}`);
    await options.nth(i).click();
  }
  await page.getByRole("heading", { name: "Empiezas en HSK 2" }).waitFor();
  await fits("el resultado");
  await shot("resultado");
  await ctx.setOffline(true);
  await page.getByRole("button", { name: "Empezar en HSK 2" }).click();
  check("sin red lo dice y no se va", await page.getByText("No se pudo guardar. Intenta de nuevo.").waitFor().then(() => true, () => false));
  await ctx.setOffline(false);
  await page.getByRole("button", { name: "Empezar en HSK 2" }).click();
  await home();
  await page.getByRole("heading", { name: "Tu clase de hoy" }).waitFor();
  await page.locator("[data-recalc=false]").first().waitFor({ state: "attached" });
  const card = await view.locator("section[aria-labelledby=today-title]").innerText();
  check("vuelve a Inicio con la clase de HSK 2", (await level()) === 2 && card.includes("Primero dime cuáles de estas"), card);
  await shot("clase");

  // Al cambiar de nivel también se ofrece; el resultado dice cuál hay guardado.
  await page.getByRole("button", { name: /^Ver los/ }).click();
  await page.getByRole("button", { name: /Cambiar$/ }).click();
  await entry.click();
  await page.getByRole("button", { name: /No sé nada de chino/ }).click();
  check("dice el nivel guardado", await page.getByText("Hoy tienes guardado HSK 2.").waitFor().then(() => true, () => false));
  await page.getByRole("button", { name: "Empezar en HSK 1" }).click();
  await home();
  await page.getByText(/desde HSK 1/).or(page.getByRole("button", { name: /^Ver los/ })).first().waitFor();
  await page.locator("[data-recalc=false]").first().waitFor({ state: "attached" });
  check("el nivel nuevo reemplaza al anterior", (await level()) === 1 && !(await view.locator("section[aria-labelledby=today-title]").innerText()).includes("Presentar a alguien"));

  const none = await Promise.all(["student_answers", "student_known_flags", "student_word_state"].map(async (t) => (await db.from(t).select("*", { count: "exact", head: true }).eq("student_id", student)).count));
  check("no guarda respuestas ni marca palabras", none.every((n) => n === 0), none);
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
