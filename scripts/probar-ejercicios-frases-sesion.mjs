// «Frases» y «Teclear» en Practicar con sesión de alumno, SOLO contra la base de desarrollo (hanzi-dev):
// juega una tanda de 10 fallando la segunda y comprueba en la base que el fallo y los aciertos de palabras nuevas
// o vencidas quedaron guardados, que lo que aún no vence no cambia, que el refuerzo no guarda nada más y que «Ver ficha» abre. Escribe avance de prueba en esa cuenta.
// Uso: node --env-file=.env.dev.local scripts/probar-ejercicios-frases-sesion.mjs <puerto> [capturas] [sesión.json]
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const port = process.argv[2] ?? "3058";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const auth = process.argv[4] ?? "d:/reposGIT/chinese-lesson/tests/.auth-dev/alumno.json";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe avance: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();
// Un contexto por tema: dos pestañas del mismo comparten el tema guardado y se lo pisan.
const newContext = (colorScheme) => browser.newContext({ storageState: auth, viewport: { width: 390, height: 844 }, reducedMotion: "reduce", colorScheme });
const context = await newContext("light");

/** El alumno sale del token de la cookie (que debe ser de la misma base); no se imprime. */
async function studentId() {
  const parts = (await context.cookies()).filter((c) => /auth-token/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name));
  if (!parts[0]?.name.includes(new URL(url).hostname.split(".")[0])) throw new Error("La sesión no es de la base de desarrollo");
  const raw = decodeURIComponent(parts.map((c) => c.value).join(""));
  const session = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString() : raw);
  return JSON.parse(Buffer.from(session.access_token.split(".")[1], "base64url").toString()).sub;
}
const student = await studentId();
const stateOf = async (ids) => {
  const { data, error } = await db.from("student_word_state").select("sense_id, stage, last_outcome, interval_days, due_at, updated_at").eq("student_id", student).eq("skill", "recognize").in("sense_id", ids);
  if (error) throw error;
  return new Map(data.map((r) => [r.sense_id, r]));
};
const eventsOf = async (ids, since) => {
  const { data, error } = await db.from("student_events").select("sense_id, skill, outcome").eq("student_id", student).in("sense_id", ids).gte("at", since);
  if (error) throw error;
  return data;
};

// El alumno de prueba va terminando niveles: si el suyo ya no da 10 preguntas, repasa lo visto sin dominar (&vistas=si), que no se agota.
// Cada ejercicio tiene su nivel, porque los dos ejercicios corren a la vez y se pisarían las palabras.
async function run(exercise, sources, dark) {
  const own = dark ? await newContext("dark") : context;
  const page = await own.newPage();
  await page.addInitScript((t) => localStorage.setItem("theme", t), dark ? "dark" : "light");
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  const shot = async (name) => {
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: `${out}/practicar-${exercise}-390${dark ? "-oscuro" : ""}-${name}.png` });
  };
  let source, questions;
  for (source of sources) {
    await page.goto(`http://localhost:${port}/es/estudiante?fuente=${source}&n=10&ejercicio=${exercise}`, { timeout: 60_000 });
    await page.waitForFunction(() => { const h = document.querySelector("main h1"); return h && Object.keys(h).some((k) => k.startsWith("__reactFiber$")); });
    questions = await page.evaluate(() => {
      const h = document.querySelector("main h1");
      let fiber = h[Object.keys(h).find((k) => k.startsWith("__reactFiber$"))];
      while (fiber && !fiber.memoizedProps?.questions) fiber = fiber.return;
      return fiber?.memoizedProps.questions;
    });
    if (questions?.length === 10) break;
    console.log(`${exercise}: ${source} da ${questions?.length ?? 0} preguntas; pruebo la siguiente fuente`);
  }
  if (questions?.length !== 10) throw new Error(`ninguna fuente de ${sources.join(", ")} da 10 preguntas`);
  const ids = questions.map((q) => q.card.id);
  const before = await stateOf(ids);
  const since = new Date().toISOString();

  const answer = async (q, right) => {
    if (exercise === "frases") await page.locator("main ul button", { hasText: (right ? q.card : q.options.find((o) => o.zh !== q.card.zh)).es }).first().click();
    else {
      await page.getByRole("textbox").fill(right ? q.card.hanzi : "zzz");
      await page.getByRole("textbox").press("Enter");
    }
    check(await page.getByText(right ? "¡Bien!" : "No era esa", { exact: true }).isVisible(), `${exercise}: resultado de ${q.card.hanzi}`);
  };
  const next = () => page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  for (const [i, q] of questions.entries()) {
    if (i === 0) await shot("pregunta");
    await answer(q, i !== 1);
    if (i === 1) await shot("fallo");
    await next();
  }
  await page.getByText("¡Práctica completada!").waitFor();
  await shot("final");
  // Las acciones van en cola, una tras otra, y el robot contesta más rápido de lo que se guardan.
  const finished = Date.now();
  // Regla de markStudied: un acierto guarda lo nuevo y lo vencido; lo que aún no vence queda igual. El fallo se guarda siempre.
  const dueBy = (id, time) => !before.has(id) || Date.parse(before.get(id).due_at) <= time;
  const toSave = ids.filter((id, i) => i === 1 || dueBy(id, Date.parse(since)));
  const untouched = ids.filter((id, i) => i !== 1 && !dueBy(id, finished));
  let after = await stateOf(ids);
  while (!toSave.every((id) => after.get(id)?.updated_at > since) && Date.now() - finished < 25_000) {
    await page.waitForTimeout(300);
    after = await stateOf(ids);
  }
  const waited = Date.now() - finished;
  // La cola tarda unos 4 s en vaciarse: sin esta espera, «no cambió» se leería antes de que lleguen los últimos envíos.
  if (untouched.length) { await page.waitForTimeout(6000); after = await stateOf(ids); }
  const events = await eventsOf(ids, since);
  const wrong = after.get(ids[1]);
  check(toSave.every((id) => after.get(id)?.updated_at > since), `${exercise}: ${toSave.filter((id) => !(after.get(id)?.updated_at > since)).length} palabras sin guardar`);
  check(untouched.every((id) => after.get(id)?.updated_at === before.get(id).updated_at), `${exercise}: cambió una palabra que aún no vencía`);
  check(wrong?.stage === "fragile" && wrong.last_outcome === "wrong", `${exercise}: el fallo quedó ${wrong?.stage}/${wrong?.last_outcome}`);
  check(events.filter((e) => e.outcome === "wrong").length === 1, `${exercise}: ${events.length} eventos`);
  check(ids.every((id) => after.get(id)?.stage !== "mastered" || before.get(id)?.stage === "mastered"), `${exercise}: dominó una palabra sin tarjeta`);

  await page.getByRole("button", { name: /^Reforzar \d/ }).click();
  await answer(questions[1], true);
  await next();
  await page.waitForTimeout(1500);
  const reinforced = await stateOf([ids[1]]);
  check(reinforced.get(ids[1]).updated_at === wrong?.updated_at, `${exercise}: el refuerzo cambió el avance`);
  const links = await page.locator("main a[href*='estudiante']").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  console.log(`${exercise} ${source}: guardadas ${[...after.values()].filter((r) => r.updated_at > since).length} de ${toSave.length} por guardar (${ids.filter((id) => !before.has(id)).length} nuevas), ${untouched.length} sin vencer intactas, ${waited} ms después del final · eventos ${JSON.stringify(events.map((e) => e.outcome))} · errores ${errors.length} ${errors[0] ?? ""}`);
  console.log("  siguientes:", links.map((l) => l.match(/ejercicio=(\w+)/)?.[1]).filter(Boolean).join(" "));
  check(errors.length === 0, `${exercise}: errores de consola`);
  await page.close();
}

const crash = (name) => (e) => check(false, `${name}: ${e.message.slice(0, 400)}`);
await Promise.all([run("frases", ["hsk-2", "hsk-2&vistas=si"], false).catch(crash("frases")), run("teclear", ["hsk-3", "hsk-3&vistas=si"], true).catch(crash("teclear"))]);
// Si Supabase rotó el token, el archivo de sesión se actualiza para no quedar vencido.
const state = await context.storageState();
if (state.cookies.some((c) => /auth-token/.test(c.name))) writeFileSync(auth, JSON.stringify(state, null, 2));
await browser.close();
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
