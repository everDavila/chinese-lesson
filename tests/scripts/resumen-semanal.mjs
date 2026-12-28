// «Resumen semanal» en /lab contra la base de DESARROLLO. Crea un alumno temporal con tres semanas de
// práctica inventada, comprueba cada cifra de la pantalla contra lo sembrado, toma las capturas y lo borra.
// Comprueba también el aviso de Inicio y /estudiante/semana, con las palabras conocidas en una clase.
// Uso: node --env-file=.env.dev.local tests/scripts/resumen-semanal.mjs [puerto=3069] [antes]
// «antes»: solo la captura de Inicio, contra un build sin el aviso.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3069"}/es`;
const lab = `${base}/lab/resumen-semanal`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const n = new Date();
const dir = path.join(main, "bitacora-capturas", `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };

// El lunes de la última semana cerrada, en Lima.
const limaNow = new Date(Date.now() - 5 * 3600_000);
const monday = new Date(Date.UTC(limaNow.getUTCFullYear(), limaNow.getUTCMonth(), limaNow.getUTCDate() - ((limaNow.getUTCDay() + 6) % 7) - 7));
const day = (offset) => new Date(monday.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
const at = (offset, minute = 0) => new Date(Date.parse(`${day(offset)}T15:00:00Z`) + minute * 60_000).toISOString(); // 10:00 en Lima

const words = must(await db.from("word_levels").select("sense_id, words!inner(hanzi)").eq("standard", "hsk-3.0").lte("level", 2).not("sense_id", "is", null).order("source_order").limit(400));
const of = (h) => words.find((w) => w.words.hanzi === h)?.sense_id;
const [buy, sell] = [of("买"), of("卖")];
if (!buy || !sell) throw new Error("Faltan 买 o 卖 en la base");
const others = words.map((w) => w.sense_id).filter((id) => id !== buy && id !== sell);

const email = `semana-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const browser = await chromium.launch();
try {
  const mine = (rows) => rows.map((r) => ({ student_id: student, ...r }));
  // Hace tres semanas, un solo día (−14); la anterior, 30 min en dos días; la última, 65 min en cuatro.
  must(await db.from("student_sessions").insert(mine([[-12, 9], [-7, 20], [-5, 10], [0, 20], [2, 25], [3, 12], [6, 8]].map(([d, m]) => ({ started_at: at(d), active_ms: m * 60_000 })))));
  const ev = (sense_id, outcome, d, m) => ({ sense_id, skill: "recognize", exercise: "card", outcome, at: at(d, m) });
  must(await db.from("student_events").insert(mine([
    ...others.slice(0, 3).flatMap((id) => [ev(id, "wrong", -7, 1), ev(id, "correct", 0, 1), ev(id, "correct", 2, 1)]), // 3 que ahora recuerda
    ...others.slice(3, 8).map((id) => ev(id, "correct", 2, 2)), // 5 nuevas
  ])));
  must(await db.from("student_word_state").insert(mine(others.slice(0, 12).map((sense_id) => ({ sense_id, skill: "recognize", stage: "seen", due_at: at(6) })))));
  const answer = (d, m, over) => ({ exercise: "escuchar", sense_id: buy, hit: true, at: at(d, m), ...over });
  const pair = { hit: false, error_kind: "tone", chosen_sense: sell, chosen: "卖 mài", expected: "买 mǎi" };
  const tone = { exercise: "tonos", sense_id: others[0], hit: false, error_kind: "tone", chosen: "2", expected: "3" };
  const grammar = (item, hit) => ({ exercise: "gramatica", sense_id: null, item, hit, ...(hit ? {} : { error_kind: "order" }) });
  // Se insertan por grupos con las mismas columnas: PostgREST exige filas iguales.
  const full = (r) => ({ student_id: student, sense_id: null, item: null, error_kind: null, chosen_sense: null, chosen: null, expected: null, ...r });
  must(await db.from("student_answers").insert([
    answer(-7, 1, pair), answer(-5, 1, pair), answer(0, 1, pair), answer(2, 1),
    ...[-7, -5, 0, 2].map((d) => answer(d, 2, tone)),
    ...[[-7, 3], [-5, 3], [-5, 4]].map(([d, m]) => answer(d, m, grammar("zai-lugar-1", false))),
    ...[[0, 5], [2, 5], [3, 5]].map(([d, m]) => answer(d, m, grammar("zai-lugar-2", true))),
  ].map(full)));

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const text = async () => (await page.locator("main").innerText()).replace(/\s+/g, " ");
  const has = async (name, ...parts) => { const t = await text(); check(name, parts.every((p) => t.includes(p)), t); };
  const shot = async (name, scheme = "light") => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (const [part, y] of [["arriba", 0], ["abajo", 640]]) {
      if (part === "abajo" && name.includes("floja")) continue;
      await page.evaluate((top) => scrollTo(0, top), y);
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(dir, `semana-${name}-${part}.png`) });
    }
    await page.emulateMedia({ colorScheme: "light" });
  };
  const noOverflow = async (where) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      check(`${where}: nada se sale a ${width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
  };

  const before = process.argv[3] === "antes";
  if (!before) {
  await page.goto(lab);
  await page.getByText("Ejemplo con datos inventados").waitFor();
  await has("sin sesión se ve el ejemplo, dicho", "Entra con tu cuenta para ver la tuya", "Practicaste 5 días", "2 h 5 min en total, 30 min más que la semana anterior.");
  await noOverflow("ejemplo");
  await shot("1-ejemplo-390");
  await shot("1-ejemplo-390-oscuro", "dark");
  }

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  // Inicio: el aviso en «Tu ritmo» y la página fuera del laboratorio. Una clase del martes con dos palabras nuevas.
  const plan = { version: 1, minutes: 15, note: "Hoy toca algo.", newSenses: others.slice(20, 22), blocks: [{ kind: "nuevas", size: 2, why: "Palabras nuevas.", senses: others.slice(20, 22) }, { kind: "escuchar", size: 2, why: "Escuchar.", senses: others.slice(20, 22) }] };
  const cls = must(await db.from("student_classes").insert({ student_id: student, minutes: 15, plan, day: day(1), created_at: at(1), block: 1 }).select("id").single());
  await page.goto(base);
  if (before) {
    const rhythm = page.locator("#rhythm-title");
    await rhythm.waitFor();
    await rhythm.evaluate((e) => e.parentElement.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, "semana-inicio-antes-390.png") });
  } else {
  const notice = page.getByRole("link", { name: /^Tu semana pasada/ });
  await notice.waitFor();
  check("Inicio avisa de la semana pasada", (await notice.innerText()).includes("4 días · 1 h 5 min"), await notice.innerText());
  for (const [scheme, tail] of [["light", ""], ["dark", "-oscuro"]]) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await notice.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, `semana-inicio-aviso-390${tail}.png`) });
    if (scheme === "light") { await page.setViewportSize({ width: 1280, height: 900 }); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); await page.screenshot({ path: path.join(dir, "semana-inicio-aviso-1280.png") }); await page.setViewportSize({ width: 390, height: 844 }); }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await notice.click();
  await page.waitForURL(/\/estudiante\/semana$/);
  await page.getByRole("heading", { level: 1, name: "Practicaste 4 días" }).waitFor();
  const real = (await page.locator("main").filter({ visible: true }).innerText()).replace(/\s+/g, " ");
  check("las 2 palabras de la clase cuentan como nuevas", real.includes("palabras nuevas 7"), real);
  check("sin franja ni ejemplo", !/piloto|Ver un ejemplo/i.test(real));
  await shot("inicio-pagina-390");
  await shot("inicio-pagina-390-oscuro", "dark");
  await page.getByRole("link", { name: "Semana anterior" }).click();
  await page.waitForURL(/\/estudiante\/semana\?semana=/);
  check("las otras semanas siguen en la misma ruta", await page.getByRole("heading", { level: 1, name: "Practicaste 2 días" }).waitFor().then(() => true, () => false));
  must(await db.from("student_classes").delete().eq("id", cls.id).select("id"));

  await page.goto(lab);
  await page.getByRole("heading", { level: 1, name: "Practicaste 4 días" }).waitFor();
  await has("tiempo, contra la semana anterior", "1 h 5 min en total, 35 min más que la semana anterior.");
  await has("5 palabras nuevas y 3 que ahora recuerda", "palabras nuevas 5 palabras que ahora sí recuerdas 3");
  await has("lo superado", "Ya no te cuesta 在 + lugar + verbo Lo habías fallado 3 veces");
  await has("lo que sigue costando, con sus cuentas", "Tonos 2 y 3 Fallaste 4 de 4", "买 y 卖", "Fallaste 3 de 4");
  await has("un solo siguiente paso", "Es lo que más fallaste: tonos 2 y 3. También tienes 12 palabras por repasar.");
  await noOverflow("semana real");
  await shot("2-real-390");
  check("en la última semana no hay «siguiente»", (await page.getByRole("link", { name: "Semana siguiente" }).count()) === 0);
  const href = await page.getByRole("link", { name: "Practicar tonos 2 y 3" }).getAttribute("href");

  await page.getByRole("link", { name: "Semana anterior" }).click();
  await page.getByRole("heading", { level: 1, name: "Practicaste 2 días" }).waitFor();
  await has("la anterior se cuenta como estaba ese domingo", "30 min en total, 21 min más que la semana anterior.", "palabras nuevas 3 palabras que ahora sí recuerdas 0", "在 + lugar + verbo Fallaste 3 de 3");
  check("en semanas pasadas no propone nada ni dice superado", !/Empieza la semana|Ya no te cuesta/.test(await text()));
  await page.getByRole("link", { name: "Semana anterior" }).click();
  await page.getByRole("heading", { level: 1, name: "Practicaste 1 día" }).waitFor();
  await has("con un solo día no hay diagnóstico", "9 min en total.", "Con tan poco no se puede decir qué te cuesta");
  check("ni palabras ni «Te sigue costando»", !/Te sigue costando|palabras nuevas/.test(await text()));
  check("no hay semanas antes de la primera práctica", (await page.getByRole("link", { name: "Semana anterior" }).count()) === 0);
  await shot("3-floja-390");

  await page.goto(`${lab}?semana=2030-01-01`);
  await page.getByRole("heading", { level: 1, name: "Practicaste 4 días" }).waitFor();
  check("una semana futura muestra la última", true);

  // Con la última semana floja, propone volver con 10 palabras.
  must(await db.from("student_sessions").delete().eq("student_id", student).in("started_at", [at(2), at(3), at(6)]).select("id"));
  await page.goto(lab);
  await page.getByRole("heading", { level: 1, name: "Practicaste 1 día" }).waitFor();
  await has("semana floja: algo corto", "Hay 12 palabras por repasar. Con 10 basta para volver.", "10 min menos que la semana anterior");
  await shot("4-floja-ultima-390");
  await page.getByRole("link", { name: "Repasar 10 palabras" }).click();
  await page.waitForURL(/\/estudiante\?/);
  await page.getByText(/1 ?(\/|de) ?10/).first().waitFor();
  check("el botón abre el repaso de 10", true);
  await page.goto(new URL(href, base).href);
  await page.getByRole("heading", { name: /tono/i }).or(page.getByText(/tono/i)).first().waitFor();
  check("«Practicar tonos» abre Tonos", new URL(page.url()).searchParams.get("ejercicio") === "tonos");
  }
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  console.log(gone ? `✗ no se borró el alumno temporal: ${gone.message}` : "· alumno temporal borrado");
}
console.log(failures.length ? `\n${failures.length} fallas` : "\nTodo bien");
process.exitCode = failures.length ? 1 : 0;
