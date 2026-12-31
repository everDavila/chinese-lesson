// «Pide tu clase» en /lab contra la base de DESARROLLO y DeepSeek real (unos seis pedidos, ~USD 0,01). Alumno temporal
// que se borra. Pide, empieza, choca con la clase a medias, la reemplaza y mira que el pedido no se guarde.
// Uso: node --env-file=.env.dev.local tests/scripts/pide-tu-clase.mjs [puerto=3075] [carpeta de capturas] [ancho=390] [light|dark]
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3075", dir, w = "390", scheme = "light"] = process.argv.slice(2);
const width = Number(w);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
let production;
try { production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, ""); } catch { /* sin .env.local en este worktree */ }
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const batchOf = (level, title) => JSON.parse(readFileSync(`contenido/tandas-hsk${level}.json`, "utf8")).tandas.find((b) => b.titulo === title).palabras.map((p) => p.hanzi ?? p);

const email = `pide-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").lte("level", 2).order("source_order").limit(600);
  if (le) throw le;
  const hanziOf = new Map(levels.map((r) => [r.sense_id, r.words.hanzi]));
  const seen = levels.filter((r) => ["疼", "药"].includes(r.words.hanzi)).map((r) => r.sense_id);
  await db.from("student_settings").upsert({ student_id: student, start_level: 2, class_minutes: 15 });
  const { error: se } = await db.from("student_word_state").insert(seen.map((sense_id) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() })));
  if (se) throw se;

  const ctx = await browser.newContext({ viewport: { width, height: width < 1000 ? 844 : 800 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: scheme });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => {
    check(`${name}: nada se sale a lo ancho`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (dir) await page.screenshot({ path: path.join(dir, `pide-piloto-${name}-${width}${scheme === "dark" ? "-oscuro" : ""}.png`) });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  const h1 = () => page.locator("main h1").first().innerText();
  const field = page.locator("#class-request");
  const ask = async (text) => { await field.fill(text); await button("Preparar mi clase").click(); };
  const reopen = async () => { await page.goto(`${base}/lab/pide-tu-clase`); await field.waitFor(); };

  await page.goto(`${base}/lab/pide-tu-clase`);
  await page.getByText("Entra con tu cuenta").waitFor();
  check("sin sesión invita a entrar y no deja pedir", (await field.count()) === 0);
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await reopen();
  check("vacío no deja mandar", await button("Preparar mi clase").isDisabled());
  await shot("1-pedir");
  await ask("escríbeme a yo@correo.com");
  check("avisa si hay datos personales, sin mandar nada", /correos/.test(await page.locator("main [role=alert]").innerText()));

  // Un pedido con tema claro. 疼 y 药 ya las vio.
  await ask("Me duele el estómago y quiero decir qué me pasa");
  await page.getByText(/palabras nuevas$/).waitFor();
  const title = await h1();
  check("elige un tema de salud", ["Me siento mal", "Ir al médico", "En el hospital"].includes(title), title);
  check("el foco va al título de la respuesta", await page.evaluate(() => document.activeElement?.tagName === "H1"));
  const listed = await page.locator("section[aria-label='Palabras de la clase'] li span[lang=zh-Hans]").allInnerTexts();
  check("cinco nuevas en 15 minutos, sin las ya vistas", listed.length === 5 && !listed.includes("疼") && !listed.includes("药"), listed);
  await shot("2-tema");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await shot("2b-tema-abajo");

  await button("Empezar · 15 min").click();
  await page.waitForURL(/\/estudiante\/clase/);
  await page.getByRole("button", { name: "Empezar", exact: true }).waitFor();
  const rows = async () => (await db.from("student_classes").select("id, plan, finished_at, block").eq("student_id", student).order("created_at")).data;
  const [first] = await rows();
  const planned = first.plan.newSenses.map((id) => hanziOf.get(id));
  check("la clase guardada enseña justo las palabras que se mostraron, en ese orden", JSON.stringify(planned) === JSON.stringify(listed), { planned, listed });
  await shot("3-clase");

  // Con esa a medias, pedir otra pregunta antes de cerrarla.
  await reopen();
  await button("Prefiero ver los 100 temas").click();
  check("su nivel va primero", /HSK 2, tu nivel/.test(await page.locator("main h2").first().innerText()));
  await page.getByRole("searchbox").fill("jichang");
  await page.getByRole("button", { name: /^Viajar/ }).waitFor();
  check("busca por pinyin sin tonos", (await page.locator("main section button").count()) === 1);
  await page.getByRole("searchbox").fill("zzzz");
  check("dice si no hay temas", await page.getByText("No hay temas con «zzzz»").isVisible());
  await page.getByRole("searchbox").fill("");
  await shot("4-temas");
  await page.getByRole("button", { name: /^Viajar/ }).click();
  await button("Empezar · 15 min").click();
  await page.getByText("Tienes una clase a medias").waitFor();
  check("no cerró nada sin preguntar", (await rows()).length === 1 && (await rows())[0].finished_at === null);
  await shot("5-a-medias");
  await button("Empezar esta").click();
  await page.waitForURL(/\/estudiante\/clase/);
  await page.getByRole("button", { name: "Empezar", exact: true }).waitFor();
  const after = await rows();
  const viajar = batchOf(2, "Viajar");
  check("la otra queda cerrada donde iba y la nueva es de Viajar", after.length === 2 && after[0].finished_at !== null && after[1].finished_at === null && after[1].plan.newSenses.every((id) => viajar.includes(hanziOf.get(id))), after.map((r) => [r.finished_at, r.plan.note]));

  await reopen();
  await ask("Quiero hablar de criptomonedas");
  await page.getByText(/No tengo un tema de/).waitFor();
  await shot("6-no-hay");
  await reopen();
  await button("No sé qué estudiar").click();
  await page.getByText("Sigue con tu clase de hoy").waitFor();
  await shot("7-hoy");
  await reopen();
  await button("Me cuesta entender cuando hablan").click();
  await page.getByText("Entonces, a entrenar el oído").waitFor();
  await shot("8-oido");
  await reopen();
  await ask("asdf jkl");
  await page.getByText("No entendí qué necesitas").waitFor();
  check("conserva lo escrito para corregirlo", (await field.inputValue()) === "asdf jkl");
  await shot("9-no-entendi");

  // Sin conexión: conserva el pedido y deja elegir el tema.
  await reopen();
  await ctx.setOffline(true);
  await ask("quiero pedir un café");
  await page.getByText("No pude buscar tu clase").waitFor();
  check("al caerse, el pedido sigue ahí y hay temas", (await page.getByText("«quiero pedir un café»").isVisible()) && (await page.locator("main section button").count()) === 100);
  await shot("10-caida");
  await ctx.setOffline(false);
  await button("Intentar otra vez").click();
  await page.getByText(/palabras? nuevas?$/).waitFor();
  check("al volver la conexión, reintenta", true);

  // Lo que se cuenta, y que el alumno no pueda leerlo ni liberar gasto.
  const { data: usage } = await db.from("class_request_usage").select("*").eq("student_id", student);
  check("cuenta los pedidos y no guarda el texto", usage.length === 1 && usage[0].calls >= 5 && Object.keys(usage[0]).sort().join() === "calls,day,student_id", usage);
  const mine = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await mine.auth.signInWithPassword({ email, password });
  check("el alumno no lee el uso", Boolean((await mine.from("class_request_usage").select("*")).error));
  check("ni ajusta el gasto sin el token", (await mine.rpc("class_request_settle", { p_secret: "x", p_day: usage[0].day, p_prompt_tokens: 0, p_completion_tokens: 0, p_usd: 0 })).error?.code === "42501");
  await db.from("class_request_usage").update({ calls: 20 }).eq("student_id", student);
  check("con 20 en el día ya no reserva", (await mine.rpc("class_request_reserve")).data === null);
} finally {
  await browser.close();
  const { error: del } = await db.auth.admin.deleteUser(student);
  if (del) console.log("No se borró el alumno temporal:", del.message);
}
console.log(failures.length ? `\nFallaron ${failures.length}: ${failures.join(" · ")}` : "\nTodo bien");
process.exitCode = failures.length ? 1 : 0;
