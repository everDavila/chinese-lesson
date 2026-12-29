// «Preguntar» en las fichas reales (Practicar → Estudiar y los resultados), contra la base de DESARROLLO y con
// DeepSeek real (una pregunta, menos de USD 0,01). Alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/preguntar-real.mjs [puerto=3073] [light|dark] [ancho=390] [antes]
// Con «antes» solo captura la ficha, para comparar con el código anterior.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3073"}/es`;
const theme = process.argv[3] ?? "light";
const width = Number(process.argv[4] ?? 390);
const old = process.argv[5] === "antes";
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

const { data: rows, error: le } = await db.from("word_levels").select("sense_id, source_order, level, words!inner(hanzi)").eq("standard", "hsk-3.0").in("level", [1, 4]).order("source_order").limit(1000);
if (le) throw le;
const row = (h) => rows.find((r) => r.level === 1 && r.words.hanzi === h);
const beyond = rows.find((r) => r.level === 4 && r.sense_id);
const five = ["你好", "我", "你", "叫", "什么"].map(row);
const email = `preguntar-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
let page;
try {
  const ctx = await browser.newContext({ viewport: { width, height: width > 700 ? 900 : 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: theme });
  page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => { await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); await page.waitForTimeout(350); await page.screenshot({ path: path.join(dir, `preguntar-real-${name}-${width}${theme === "dark" ? "-oscuro" : ""}.png`) }); };
  const fits = async (where) => check(`${where}: nada se sale de la pantalla`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const btn = (name) => page.getByRole("button", { name, exact: true });

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await page.goto(`${base}/estudiante?fuente=hsk-1&n=5&ejercicio=estudiar`);
  await page.getByRole("heading", { name: /^Conoce la palabra 1/ }).waitFor();
  const word = await page.locator("main p[lang=zh-Hans]").first().innerText();
  const toBottom = () => page.evaluate(() => { for (const e of [document.scrollingElement, ...document.querySelectorAll("main")]) e.scrollTo(0, 1e6); });
  if (old) {
    await toBottom();
    await shot("antes");
  } else {
    const doubt = page.locator("summary", { hasText: "¿Tienes una duda" });
    const field = page.getByLabel(/^¿Qué duda tienes/);
    check("empieza plegada", (await doubt.count()) === 1 && !(await field.isVisible()));
    await toBottom();
    await shot("plegada");
    await doubt.click();
    await field.waitFor();
    check("al abrirla la caja queda a la vista", await page.waitForTimeout(300).then(() => field.evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight - 70; })));
    await fits("la caja");
    await shot("caja");
    await field.fill("Dame otra frase");
    await ctx.setOffline(true);
    await btn("Preguntar").click();
    check("sin red lo dice y conserva la pregunta", /No pude responder/.test(await page.locator("main [role=alert]").innerText()) && (await field.inputValue()) === "Dame otra frase");
    await ctx.setOffline(false);
    const t = Date.now();
    await btn("Preguntar").click();
    const answer = page.getByTestId("ask-answer");
    await answer.waitFor();
    console.log(`   ${((Date.now() - t) / 1000).toFixed(1)} s · ${(await answer.innerText()).replace(/\n+/g, " / ").slice(0, 220)}`);
    check("responde dentro de la ficha", (await answer.innerText()).includes("puede equivocarse") && page.url().includes("ejercicio=estudiar"));
    await fits("la respuesta");
    await shot("respuesta");
    await page.getByRole("button", { name: /^Siguiente palabra/ }).click();
    await page.getByRole("heading", { name: /^Conoce la palabra 2/ }).waitFor();
    const second = await page.locator("main p[lang=zh-Hans]").first().innerText();
    check("la palabra siguiente empieza plegada y pregunta por ella", second !== word && !(await answer.count()) && !(await field.isVisible()));
    await doubt.click();
    check("la caja nombra la palabra de la ficha", (await page.locator("label", { hasText: "¿Qué duda tienes" }).innerText()).includes(second));

    // Los resultados: la ficha se abre en una hoja.
    await page.goto(`${base}/estudiante?repaso=estas&palabras=${five.map((r) => r.sense_id).join(",")}&ejercicio=elegir`);
    const results = page.getByRole("heading", { name: /^(Correctas|Palabras para reforzar)/ }).first();
    const t0 = Date.now();
    while (!(await results.count())) {
      if (Date.now() - t0 > 40_000) throw new Error("Atascado en Elegir");
      for (const l of [btn("Siguiente"), btn("Terminar"), btn("Ver resultado"), page.locator("main ul button[aria-pressed=false]:enabled")]) if ((await l.count()) && (await l.first().isVisible()) && (await l.first().isEnabled())) { await l.first().click().catch(() => {}); break; }
      await page.waitForTimeout(80);
    }
    await page.locator("main ul li button").first().click();
    const sheet = page.getByRole("dialog");
    await sheet.locator("summary", { hasText: "¿Tienes una duda" }).click();
    await sheet.getByLabel(/^¿Qué duda tienes/).fill("¿Puedo usarla sola?");
    check("en la hoja de resultados se puede escribir", await sheet.getByRole("button", { name: "Preguntar", exact: true }).isEnabled());
    await fits("la hoja");
    await shot("resultados");

    if (beyond) {
      const { error: be } = await db.from("student_word_state").insert({ student_id: student, sense_id: beyond.sense_id, skill: "recognize", stage: "seen", due_at: new Date(Date.now() - 1000).toISOString() });
      if (be) throw be;
      await page.goto(`${base}/estudiante?fuente=hsk-4&n=5&ejercicio=estudiar`);
      if (await page.getByRole("heading", { name: /^Conoce la palabra 1/ }).waitFor({ timeout: 8000 }).then(() => true, () => false)) check("fuera de HSK 1 a 3 no se ofrece", (await doubt.count()) === 0);
      else console.log("   sin comprobar: no se pudo estudiar HSK 4");
    } else console.log("   sin comprobar: hanzi-dev no tiene palabras de HSK 4");
    const { data: usage } = await db.from("word_question_usage").select("calls").eq("student_id", student);
    console.log(`   llamadas a la IA: ${usage?.[0]?.calls ?? 0}`);
  }
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 3).join(" "), url: page?.url(), screen: (await page?.locator("body").innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
