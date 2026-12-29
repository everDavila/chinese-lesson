// «Escribir» (D47) con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: qué se guarda de cada
// intento y cuándo vuelve la palabra, que la guía ya no sale en las escritas y que «Ya la sé» y «No me la preguntes
// más» funcionan desde la ficha del resultado.
// Uso: node --env-file=.env.dev.local tests/scripts/escribir-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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
const strokes = (c) => JSON.parse(readFileSync(`public/hanzi-writer/${c}.json`, "utf8")).medians;

const WORDS = ["水", "人", "大", "朋友"];
const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words!inner(hanzi)").eq("standard", "hsk-3.0").eq("level", 1).in("words.hanzi", WORDS);
if (le) throw le;
const senseOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const wordOf = new Map([...senseOf].map(([h, id]) => [id, h]));
const email = `escribir-${crypto.randomUUID()}@example.com`;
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
  const button = (name) => page.getByRole("button", { name, exact: true });
  const draw = async (median) => {
    const r = await page.locator(".esc-box [role=application]").boundingBox();
    const at = ([x, y]) => [r.x + r.width * (0.06 + (x * 0.88) / 1024), r.y + r.width * (0.06 + ((900 - y) * 0.88) / 1024)];
    await page.mouse.move(...at(median[0]));
    await page.mouse.down();
    for (const p of median) await page.mouse.move(...at(p), { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(60);
  };
  const write = async (word, wrong = 0) => {
    for (const [i, c] of [...word].entries()) {
      await page.getByRole("application", { name: new RegExp(`^Casilla ${i + 1} de`) }).locator("svg").first().waitFor();
      await page.waitForTimeout(150);
      for (const [s, m] of strokes(c).entries()) {
        for (let k = 0; i === 0 && s === 0 && k < wrong; k++) await draw([[950, -60], [930, 60], [960, -40]]);
        await draw(m);
      }
    }
  };
  const open = (words) => page.goto(`${base}/estudiante?repaso=estas&palabras=${words.map((w) => senseOf.get(w)).join(",")}&ejercicio=escribir`);
  const rows = async (table, columns, enough) => {
    let data = [];
    for (let k = 0; k < 40 && !enough(data); k++) { await page.waitForTimeout(500); data = (await db.from(table).select(columns).eq("student_id", student)).data ?? []; }
    return data;
  };

  // 1. Cuatro nuevas: calcada; de memoria; con fallos; mostrada.
  await open(WORDS);
  for (let i = 0; i < 4; i++) {
    await page.locator(".esc-box [role=application] svg").first().waitFor();
    if ((await page.locator("header [role=progressbar]").getAttribute("aria-valuenow")) !== String(i + 1)) await page.waitForTimeout(300);
    check(`${WORDS[i]}: nueva, con guía`, (await button("Quitar guía").count()) === 1);
    if (WORDS[i] === "水") await write("水");
    if (WORDS[i] === "人") { await button("Quitar guía").click(); await write("人"); }
    if (WORDS[i] === "大") { await button("Quitar guía").click(); await write("大", 4); }
    if (WORDS[i] === "朋友") { await button("No me sale").click(); await button("Seguir").click(); }
    if (i === 2) {
      // Repetirla bien no cambia lo guardado.
      await page.getByRole("button", { name: "Escribirla otra vez" }).click();
      await write("大");
    }
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("el resultado cuenta las bien escritas", (await page.locator(".fin-score").innerText()).includes("2 de 4 bien escritas"), await page.locator(".fin-score").innerText());
  const events = new Map((await rows("student_events", "sense_id, skill, exercise, outcome, rating, mistakes, strokes_total, failed_strokes, used_help", (d) => d.length >= 4)).map((e) => [wordOf.get(e.sense_id), e]));
  const got = (w) => { const e = events.get(w); return e && [e.skill, e.exercise, e.outcome, e.rating, e.mistakes, e.strokes_total, e.used_help].join(); };
  check("un intento por palabra", events.size === 4 && (await db.from("student_events").select("id").eq("student_id", student)).data.length === 4, [...events]);
  check("calcada sin fallos: «Bien», no «Fácil»", got("水") === "write,strokes,correct,3,0,4,true", got("水"));
  check("de memoria sin fallos: «Fácil»", got("人")?.startsWith("write,strokes,correct,4,0,2,"), got("人"));
  check("cuatro fallos en un carácter: «Me costó»", got("大")?.startsWith("write,strokes,wrong,2,4,3,") && events.get("大").failed_strokes.join() === "0,0,0,0", [got("大"), events.get("大")?.failed_strokes]);
  check("mostrada: «No la sé»", got("朋友") === "write,strokes,gave_up,1,0,12,true", got("朋友"));
  const states = new Map((await rows("student_word_state", "sense_id, skill, interval_days, stage", (d) => d.length >= 4)).filter((s) => s.skill === "write").map((s) => [wordOf.get(s.sense_id), Number(s.interval_days)]));
  check("vuelven en 1 día, 3 días y las otras dos hoy", ["水", "人", "大", "朋友"].map((w) => states.get(w)).join() === "1,3,0,0", [...states]);

  // 2. Las marcas, en la ficha del resultado.
  const sheet = page.getByRole("dialog");
  await page.locator(".fin-row", { hasText: "人" }).click();
  await sheet.getByRole("button", { name: "Ya la sé" }).waitFor();
  if (out) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/ficha-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
  await sheet.getByRole("button", { name: "Ya la sé" }).click();
  await sheet.getByText("Listo: tardará en volver.").waitFor();
  await sheet.getByRole("button", { name: "Cerrar la ficha" }).click();
  await page.locator(".fin-row", { hasText: "朋友" }).click();
  await sheet.getByRole("button", { name: "No me la preguntes más" }).click();
  await sheet.getByText("Listo: no te la preguntaré más.").waitFor();
  await sheet.getByRole("button", { name: "Cerrar la ficha" }).click();
  const flags = await rows("student_known_flags", "sense_id, kind", (d) => d.length >= 2);
  check("quedan las dos marcas", flags.map((f) => `${wordOf.get(f.sense_id)} ${f.kind}`).sort().join() === ["人 known", "朋友 dismissed"].sort().join(), flags);
  await page.waitForTimeout(1500);
  const after = (await db.from("student_word_state").select("sense_id, stage, interval_days").eq("student_id", student).eq("skill", "write")).data;
  check("«Ya la sé» la manda a 30 días y la otra sale del todo", after.some((s) => wordOf.get(s.sense_id) === "人" && Number(s.interval_days) === 30) && after.some((s) => wordOf.get(s.sense_id) === "朋友" && s.stage === "dismissed"), after);

  // 3. Otra visita: ya escritas, empiezan de memoria.
  await open(["水", "大"]);
  await button("Ver guía").waitFor();
  check("la segunda vez empieza de memoria", (await page.locator(".esc-say").innerText()).includes("de memoria"), await page.locator(".esc-say").innerText());
  if (out) await page.screenshot({ path: `${out}/sesion-390-claro.png`, style: "nextjs-portal { display: none }" });
  // Con el marco de la app (el pie del sitio queda debajo, como en los demás ejercicios).
  for (const [width, height] of [[390, 844], [360, 640], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const gap = await page.evaluate(() => Math.round(document.querySelector(".sticky.bottom-0").getBoundingClientRect().top - Math.max(...[...document.querySelectorAll(".esc-box, .esc-say")].map((e) => e.getBoundingClientRect().bottom))));
    check(`a ${width}×${height} la casilla y su aviso caben sobre los botones`, gap >= 0, gap);
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
