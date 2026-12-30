// La clase con mala señal: celular lento, internet que se corta a mitad de «Repasar» y app cerrada con respuestas
// sin enviar. Nada de lo respondido se pierde ni se cuenta dos veces. Contra la base de DESARROLLO, con un alumno
// temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/clase-sin-senal.mjs [puerto=3075]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium, devices } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString();

const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(40)).map((r) => r.sense_id);
const email = `senal-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const student = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } })).user.id;
const events = async () => must(await db.from("student_events").select("sense_id, outcome, rating").eq("student_id", student));
/** Espera a que lleguen `n` respuestas y mira que no sobren. */
const arrive = async (n) => {
  let got = [];
  for (let i = 0; i < 24 && got.length < n; i++) { got = await events(); if (got.length < n) await new Promise((r) => setTimeout(r, 500)); }
  await new Promise((r) => setTimeout(r, 800));
  return (await events()).length;
};
const browser = await chromium.launch();
let page;
try {
  must(await db.from("student_word_state").insert(ids.map((sense_id, i) => ({ student_id: student, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: ago(2 + i / 10), updated_at: ago(3) }))).select("sense_id"));
  // Las oyó todas hoy: la clase va directo a las tarjetas (con frases primero, en abre-con-frases.mjs).
  must(await db.from("student_answers").insert(ids.map((sense_id) => ({ student_id: student, sense_id, exercise: "escuchar", hit: true, at: ago(0) }))).select("id"));
  const context = await browser.newContext({ ...devices["iPhone 13"], defaultBrowserType: undefined, locale: "es-PE", reducedMotion: "reduce" });
  page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const btn = (name) => page.getByRole("button", { name, exact: true });
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  // Un celular lento con mala señal: se toca el nivel apenas se ve.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 60_000, uploadThroughput: 40_000 });
  await page.goto(`${base}/estudiante/clase`, { waitUntil: "commit", timeout: 60_000 });
  const level = page.getByRole("button", { name: /^HSK 1/ });
  await level.waitFor({ timeout: 60_000 });
  const seen = Date.now();
  await level.tap({ noWaitAfter: true });
  const took = await level.and(page.locator(":disabled")).or(btn("Empezar la clase")).first().waitFor({ timeout: 25_000 }).then(() => Date.now() - seen, () => null);
  check("el primer toque del nivel no se pierde con señal lenta", took !== null, "se perdió");
  console.log(`   respondió en ${took} ms`);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: false });
  if (took === null) await level.tap();
  await btn("Empezar la clase").waitFor();
  await page.getByText("30 min", { exact: true }).click();
  await btn("Empezar la clase").click();
  await btn("Empezar").click();

  const known = page.getByRole("button", { name: /^Ya la sé/ });
  const review = async (n, name = /^Bien/) => {
    for (let i = 0; i < n; i++) {
      await btn("Mostrar respuesta").click();
      await page.getByRole("button", { name }).first().click();
      await btn("Mostrar respuesta").waitFor();
    }
  };
  await review(2);
  check("con internet llegan 2 de 2", (await arrive(2)) === 2, (await events()).length);
  await context.setOffline(true);
  await review(3);
  await review(1, /^Otra vez|^No/);
  await btn("Mostrar respuesta").click();
  await known.click();
  await btn("Mostrar respuesta").waitFor();
  check("sin internet no llega nada, y la clase sigue", (await events()).length === 2);
  await context.setOffline(false);
  await review(1);
  const back = await arrive(8);
  check("al volver internet llegan las 8", back === 8, back);
  // La respuesta del servidor se pierde en el camino: el celular reintenta algo que ya se guardó.
  let lost = 0;
  await page.route("**/estudiante/clase", async (route) => {
    if (route.request().method() !== "POST" || lost >= 2) return route.continue();
    lost++;
    await route.fetch().catch(() => {});
    await route.abort();
  });
  await btn("Mostrar respuesta").click();
  await known.click();
  await btn("Mostrar respuesta").waitFor();
  await page.waitForTimeout(1500);
  await review(1);
  await page.waitForTimeout(1500);
  await page.unroute("**/estudiante/clase");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  const retried = await arrive(10);
  check("reintentar lo ya guardado no lo duplica", lost === 2 && retried === 10, { lost, retried });
  // Se corta otra vez y se cierra la app con dos respuestas sin enviar.
  await context.setOffline(true);
  await review(2);
  // Lo respondido ya está apuntado en el celular (IndexedDB tarda unos milisegundos).
  let queued = 0;
  for (let i = 0; i < 50 && queued < 2; i++) {
    queued = await page.evaluate(() => new Promise((done) => {
      const open = indexedDB.open("renshi");
      open.onsuccess = () => { const all = open.result.transaction("outbox").objectStore("outbox").count(); all.onsuccess = () => { open.result.close(); done(all.result); }; };
      open.onerror = () => done(0);
    }));
    if (queued < 2) await page.waitForTimeout(100);
  }
  check("sin internet quedan 2 en la cola del celular", queued === 2, queued);
  await page.close();
  await context.setOffline(false);
  page = await context.newPage();
  page.setDefaultTimeout(30_000);
  await page.goto(`${base}/estudiante/clase`);
  await btn("Empezar").waitFor();
  const reopened = await arrive(12);
  check("al abrir de nuevo llegan las 12", reopened === 12, reopened);
  const all = await events();
  check("ninguna se cuenta dos veces", new Set(all.map((e) => e.sense_id)).size === all.length, all.length);
  const states = new Map(must(await db.from("student_word_state").select("sense_id, due_at, last_outcome").eq("student_id", student)).map((s) => [s.sense_id, s]));
  check("cada una quedó con su fecha nueva", all.every((e) => Date.parse(states.get(e.sense_id).due_at) > Date.now() - 60_000), all.map((e) => states.get(e.sense_id)));
  const sure = all.filter((e) => e.outcome === "known").map((e) => Math.round((Date.parse(states.get(e.sense_id).due_at) - Date.now()) / 86_400_000));
  check("los dos «Ya la sé» se fueron a un mes, una sola vez", sure.join() === "30,30", sure);
} catch (e) {
  check("el recorrido terminó", false, { error: e.message.split("\n").slice(0, 4).join(" "), url: page?.url(), screen: (await page?.locator("main").first().innerText().catch(() => ""))?.slice(0, 400) });
} finally {
  await browser.close();
  const { error } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
