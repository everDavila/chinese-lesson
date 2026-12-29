// «Preguntar en la ficha» en /lab contra la base de DESARROLLO y DeepSeek real (dos preguntas, menos de
// USD 0,01). Alumno temporal que se borra. Comprueba avisos, sin conexión, respuesta, caché, fuera de tema,
// reporte y lo que se guarda, y toma las capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/preguntar-ficha.mjs [puerto=3068]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3068"}/es`;
const lab = `${base}/lab/preguntar-en-la-ficha`;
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

const QUESTION = "¿Puedo decir 从我家很近?";
const email = `preguntar-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const cleanCache = () => db.from("word_question_answers").delete().eq("source_order", 389).ilike("question", "%从我家很近%");
const calls = async () => (await db.from("word_question_usage").select("calls").eq("student_id", student)).data?.[0]?.calls ?? 0;
const browser = await chromium.launch();
try {
  await cleanCache();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name, scheme = "light") => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    // Con la franja del laboratorio arriba (sticky) y el bloque «Preguntar» justo debajo.
    await page.evaluate(() => scrollTo(0, document.querySelector("[data-testid=ask] h2").getBoundingClientRect().top + scrollY - 110));
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(dir, `preguntar-${name}.png`) });
    await page.emulateMedia({ colorScheme: "light" });
  };
  const noOverflow = async (where) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      check(`${where}: nada se sale a ${width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  };

  await page.goto(`${lab}?n=389`);
  await page.getByText("Entra con tu cuenta para preguntar").waitFor();
  check("sin sesión muestra la ficha pero no la caja", (await page.locator("[data-testid=ask] textarea").count()) === 0 && (await page.locator("article header").innerText()).includes("离"));
  await noOverflow("sin sesión");

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await page.goto(`${lab}?palabra=${encodeURIComponent("得")}`);
  await page.locator("[data-testid=ask] textarea").waitFor();
  check("得 ofrece sus tres fichas", (await page.getByRole("navigation", { name: "Otras palabras que se escriben igual" }).getByRole("link").count()) === 3);
  await page.goto(`${lab}?palabra=xyz`);
  check("una palabra que no está lo dice", /no está entre las 1000/.test(await page.locator("main [role=alert]").innerText()));

  await page.goto(`${lab}?n=389`);
  const field = page.locator("[data-testid=ask] textarea");
  const send = page.locator("main form button[type=submit]").last();
  const alert = page.locator("main [role=alert]");
  await field.waitFor();
  check("vacía no se puede enviar", await send.isDisabled());
  await page.getByRole("button", { name: "Dame otra frase" }).click();
  check("la sugerencia llena la caja", (await field.inputValue()) === "Dame otra frase");
  await field.fill("Escríbeme a ana@example.com");
  await send.click();
  check("un correo no sale", /Quita correos/.test(await alert.innerText()) && (await calls()) === 0);

  await field.fill(QUESTION);
  await shot("1-caja-390");
  await shot("1-caja-390-oscuro", "dark");
  await noOverflow("la caja");
  await ctx.setOffline(true);
  await send.click();
  await alert.waitFor();
  check("sin conexión lo dice y no pierde la pregunta", /No pude responder/.test(await alert.innerText()) && (await field.inputValue()) === QUESTION);
  await ctx.setOffline(false);

  const answer = page.getByTestId("ask-answer");
  let t = Date.now();
  await send.click();
  await answer.waitFor();
  const first = await answer.innerText();
  console.log(`   ${((Date.now() - t) / 1000).toFixed(1)} s · ${first.replace(/\n+/g, " / ")}`);
  check("responde y avisa que puede equivocarse", first.includes("puede equivocarse") && first.includes("离"));
  check("los ejemplos llevan pinyin y audio", (await answer.locator("li span[lang=zh-Latn]").count()) > 0 && (await answer.getByRole("button", { name: /^Escuchar/ }).count()) > 0);
  check("el foco va a la respuesta", await answer.evaluate((el) => el === document.activeElement));
  await noOverflow("la respuesta");
  await shot("2-respuesta-390");
  await shot("2-respuesta-390-oscuro", "dark");
  check("cuenta una llamada", (await calls()) === 1, await calls());

  await answer.getByRole("button", { name: "Reportar esta respuesta" }).click();
  await page.getByText("La respuesta está mal", { exact: true }).click();
  check("el reporte solo ofrece dos motivos", (await page.locator("[data-testid=report-dialog] input[type=radio]").count()) === 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(dir, "preguntar-3-reportar-390.png") });
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByText("Gracias, lo revisamos.").waitFor();
  const { data: reports } = await db.from("content_reports").select("exercise, item_id, question, expected").eq("user_id", student);
  check("el reporte lleva la pregunta y la respuesta", reports?.length === 1 && reports[0].exercise === "preguntar" && reports[0].item_id === "389" && reports[0].question.includes("从我家很近") && reports[0].expected.length > 10, reports);
  await page.getByTestId("report-dialog").waitFor({ state: "detached" });

  await page.getByRole("button", { name: "Preguntar otra cosa" }).click();
  check("empieza de nuevo, vacía", (await field.inputValue()) === "");
  await field.fill("puedo decir  从我家很近");
  t = Date.now();
  await send.click();
  await answer.waitFor();
  console.log(`   repetida: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  const again = await answer.innerText();
  check("la misma duda, escrita distinto, sale del caché sin gastar", again.split("\n").slice(2).join() === first.split("\n").slice(2).join() && (await calls()) === 1, await calls());

  await page.getByRole("button", { name: "Preguntar otra cosa" }).click();
  await field.fill("¿Quién ganó el mundial de 2022?");
  await send.click();
  await alert.waitFor();
  check("fuera de tema lo dice, sin responder", /solo respondo dudas de chino/.test(await alert.innerText()), await alert.innerText());

  const { data: cached } = await db.from("word_question_answers").select("*").eq("source_order", 389).ilike("question", "%从我家很近%");
  check("la pregunta queda guardada sin decir de quién", cached?.length === 1 && !JSON.stringify(cached).includes(student), cached);
  const { data: off } = await db.from("word_question_answers").select("key").ilike("question", "%mundial de 2022%");
  check("lo que está fuera de tema no se guarda", off?.length === 0, off);
} finally {
  await browser.close();
  await db.from("content_reports").delete().eq("user_id", student);
  await cleanCache();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  console.log(gone ? `✗ no se borró el alumno temporal: ${gone.message}` : "· alumno temporal borrado");
}
console.log(failures.length ? `\n${failures.length} fallas` : "\nTodo bien");
process.exitCode = failures.length ? 1 : 0;
