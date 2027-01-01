// Dos personas en el mismo celular: lo que Ana respondió sin internet no se guarda en la cuenta de Beto, y le llega a
// ella cuando vuelve a entrar. Contra la base de DESARROLLO, con dos alumnos temporales que se borran.
// Uso: node --env-file=.env.dev.local tests/scripts/dos-cuentas.mjs [puerto=3075]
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
const ids = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(20)).map((r) => r.sense_id);
const people = [];
const person = async (name) => {
  const who = { name, email: `${name}-${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  who.id = must(await db.auth.admin.createUser({ email: who.email, password: who.password, email_confirm: true, user_metadata: { display_name: name } })).user.id;
  people.push(who);
  must(await db.from("student_word_state").insert(ids.map((sense_id, i) => ({ student_id: who.id, sense_id, skill: "recognize", stage: "seen", interval_days: 0, due_at: new Date(Date.now() - (2 + i / 10) * 86_400_000).toISOString() }))).select("sense_id"));
  return who;
};
const count = async (who) => must(await db.from("student_events").select("id").eq("student_id", who.id)).length;
const reach = async (who, n) => { let c = 0; for (let i = 0; i < 24 && (c = await count(who)) < n; i++) await new Promise((r) => setTimeout(r, 500)); await new Promise((r) => setTimeout(r, 1000)); return count(who); };
const browser = await chromium.launch();
try {
  const [ana, beto] = [await person("ana"), await person("beto")];
  const context = await browser.newContext({ ...devices["iPhone 13"], defaultBrowserType: undefined, locale: "es-PE", reducedMotion: "reduce" });
  let page;
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const open = async () => { page = await context.newPage(); page.setDefaultTimeout(30_000); };
  const enter = async (who) => {
    await page.goto(`${base}/login`);
    await page.locator("input[type=email]").fill(who.email);
    await page.locator("input[type=password]").fill(who.password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    await page.getByRole("heading", { name: new RegExp(who.name) }).first().waitFor();
  };
  const review = async (n) => {
    for (let i = 0; i < n; i++) {
      await btn("Ver ficha completa").click();
      await page.getByRole("button", { name: /^Bien/ }).first().click();
      await btn("Ver ficha completa").waitFor();
    }
    await page.waitForTimeout(300);
  };
  const cards = () => page.goto(`${base}/estudiante?repaso=estas&palabras=${ids.slice(0, 8).join(",")}&ejercicio=tarjeta`);

  await open();
  await enter(ana);
  await cards();
  await review(1);
  check("Ana, con internet: llega 1", (await reach(ana, 1)) === 1);
  await context.setOffline(true);
  await review(2);
  await page.close();
  // Se le vence la sesión y entra Beto en el mismo celular.
  await context.clearCookies();
  await context.setOffline(false);
  await open();
  await page.goto(`${base}/login`);
  await page.waitForTimeout(1500);
  await enter(beto);
  await cards();
  await review(1);
  const his = await reach(beto, 1);
  check("Beto tiene solo la suya", his === 1, his);
  check("lo de Ana sigue esperando", (await count(ana)) === 1, await count(ana));
  // Beto sale con el botón, no con un truco, y vuelve Ana.
  await page.goto(`${base}/estudiante/perfil`);
  await page.locator("main").getByRole("button", { name: /Cerrar sesión|Salir/ }).last().click();
  await page.waitForURL((u) => !u.pathname.includes("/perfil"));
  await enter(ana);
  const hers = await reach(ana, 3);
  check("al volver Ana, llegan sus 3", hers === 3, hers);
  check("y Beto sigue con 1", (await count(beto)) === 1);
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 4).join(" "));
} finally {
  await browser.close();
  for (const p of people) check(`${p.name} se borró`, !(await db.auth.admin.deleteUser(p.id)).error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
