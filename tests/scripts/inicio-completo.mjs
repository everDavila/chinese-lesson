// Inicio entero, contra la base de DESARROLLO, con alumnos temporales que se borran: uno que lleva semanas (racha,
// semana pasada, colección a medias, palabras difíciles), uno que vuelve tras unos días y uno nuevo.
// Mira anchos, temas e idiomas, cambia la meta del día y deja capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/inicio-completo.mjs [puerto=3096] [nombre=despues]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3096"}/es`;
const tag = process.argv[3] ?? "despues";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const DAY = 86_400_000;
const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const must = ({ data, error }) => { if (error) throw error; return data; };
const cols = must(await db.from("collections").select("id, title, lessons(lesson_items(sense_id))").is("owner_id", null).order("title").limit(12));
const theme = cols.map((c) => ({ title: c.title, ids: [...new Set(c.lessons.flatMap((l) => l.lesson_items.map((i) => i.sense_id)))] })).find((c) => c.ids.length >= 30);
if (!theme) throw new Error("No hay una colección con 30 palabras");
console.log(`colección: ${theme.title} (${theme.ids.length})`);

const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "ok  " : "MAL "} ${name}`); if (!ok) { failures.push(name); if (detail !== undefined) console.log("     ", detail); } };
const browser = await chromium.launch();
const people = [];

async function student(seed) {
  const email = `inicio-todo-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
  if (error) throw error;
  const id = data.user.id;
  people.push(id);
  await seed(id);
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  return { id, storageState: await page.context().storageState() };
}
async function open({ storageState }, width, colorScheme = "light", locale = "es") {
  const page = await (await browser.newContext({ storageState, viewport: { width, height: width > 700 ? 900 : 844 }, deviceScaleFactor: 2, colorScheme, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => check(`sin errores de página (${width})`, false, e.message));
  await page.goto(base.replace(/es$/, locale));
  await page.locator("[data-recalc=false]").waitFor();
  return page;
}
async function look(who, kind, [width, scheme, locale = "es"]) {
  const page = await open(who, width, scheme, locale);
  const bad = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push("la página se desborda");
    for (const e of document.querySelectorAll(".ini, .ini *, .cla-head h1, .cla-head h2")) if (!e.closest(".sr-only") && e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push(`recorta ${e.className || e.tagName}`);
    for (const e of document.querySelectorAll(".ini :is(a, button)")) if (e.getBoundingClientRect().height < 44) out.push(`bajo: ${e.textContent}`);
    return out;
  });
  check(`${kind} ${width} ${scheme} ${locale}: cabe y se puede tocar`, bad.length === 0, bad);
  if (width >= 1024) {
    const gap = await page.evaluate(() => { const s = document.querySelector(".ini-sheet"), b = document.querySelector(".cla-box"); return s.getBoundingClientRect().top - b.getBoundingClientRect().top; });
    check(`${kind} ${width}: las dos hojas empiezan a la misma altura`, Math.abs(gap) <= 2, gap);
    const line = await page.evaluate(() => document.querySelector(".ini-title").getBoundingClientRect().bottom - document.querySelector(".cla-head > div").getBoundingClientRect().bottom);
    check(`${kind} ${width}: los títulos de las dos columnas van en la misma línea`, Math.abs(line) <= 2, line);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ fullPage: true, path: path.join(dir, `inicio-completo-${tag}-${kind}-${width}${scheme === "dark" ? "-oscuro" : ""}${locale === "es" ? "" : `-${locale}`}.png`) });
  await page.context().close();
}

const words = (student_id) => theme.ids.slice(0, 26).map((sense_id, i) => ({ student_id, sense_id, skill: "recognize", stage: i < 9 ? "mastered" : i % 5 ? "seen" : "fragile", due_at: ago(i >= 9 && i < 21 ? 1 : -4), updated_at: ago(1) }));
const events = (student_id) => theme.ids.slice(0, 26).flatMap((sense_id, i) => [3, 2, 1].map((n) => ({ student_id, sense_id, skill: "recognize", exercise: "elegir", outcome: i >= 20 && n < 3 ? "wrong" : "correct", mistakes: 0, at: ago(n + i / 100) })));
const sessions = (student_id, list) => list.map(([n, m]) => ({ student_id, started_at: ago(n + 0.01), active_ms: m * 60_000 }));
const seed = (list) => async (id) => {
  must(await db.from("student_settings").insert({ student_id: id, start_level: 1, class_minutes: 30 }));
  must(await db.from("student_word_state").insert(words(id)));
  must(await db.from("student_events").insert(events(id)));
  must(await db.from("student_sessions").insert(sessions(id, list)));
};
try {
  const [weeks, back, fresh] = await Promise.all([
    student(seed([[0, 8], [1, 22], [2, 31], [4, 12], [5, 18], [6, 25], [7, 30], [8, 20], [9, 15], [10, 24]])),
    student(seed([[5, 12], [6, 25], [7, 30], [8, 20], [9, 15], [10, 24]])),
    student(async () => {}),
  ]);
  const text = async (page) => (await page.locator(".ini").innerText()).replace(/\s+/g, " ");

  const a = await open(weeks, 390);
  const seen = await text(a);
  for (const s of [theme.title, "Tu última colección", "9 de 90", "Las que te cuestan", "6 palabras", "10 días seguidos", "Con 1 día libre", "8 de 10 min", "Tu semana pasada", "26 estudiadas · 20 dominadas"]) check(`semanas: dice «${s}»`, seen.includes(s), seen);
  check("la mejor racha no se repite si es la de ahora", !seen.includes("mejor racha"), seen);
  check("siete días, seis en tinta", (await a.locator(".ini-days > li").count()) === 7 && (await a.locator(".ini-days > li[data-done]").count()) === 6);
  const today = "日一二三四五六"[new Date(new Date().toLocaleString("en-US", { timeZone: "America/Lima" })).getDay()];
  check("el último día es hoy, con su carácter", (await a.locator(".ini-days > li[aria-current=date] .cla-z").innerText()) === today);
  for (const [name, to] of [[new RegExp(theme.title), /./], [/Las que te cuestan/, /repaso=dificiles/], [/^Tu semana pasada/, /estudiante\/semana/], [/^Tus palabras/, /estudiante\/perfil/]]) {
    const href = await a.locator(".ini").getByRole("link", { name }).getAttribute("href");
    check(`enlace ${name}`, to.test(href), href);
  }
  // La meta: se cambia en su sitio, se guarda y sigue al recargar.
  await a.getByRole("button", { name: "Cambiar la meta diaria" }).click();
  await a.locator(".ini-goal select").selectOption("5");
  check("con 5 minutos la meta está cumplida", (await text(a)).includes("Cumplida"));
  let saved;
  for (let i = 0; i < 20 && saved !== 5; i++) { await a.waitForTimeout(300); saved = must(await db.from("student_settings").select("daily_goal_minutes").eq("student_id", weeks.id).single()).daily_goal_minutes; }
  check("la meta se guarda", saved === 5, saved);
  await a.reload();
  await a.getByText("Cumplida", { exact: true }).waitFor().then(() => check("sigue al recargar", true), () => check("sigue al recargar", false));
  must(await db.from("student_settings").update({ daily_goal_minutes: 10 }).eq("student_id", weeks.id));
  await a.locator(".ini").getByRole("link", { name: /^Tus palabras/ }).click();
  await a.waitForURL(/estudiante\/perfil/);
  check("Perfil conserva su meta", await a.getByText(/de 10 minutos activos|Meta cumplida/).first().waitFor().then(() => true, () => false));

  const b = await open(back, 390);
  const later = await text(b);
  check("al volver tras unos días lo dice sin reproche", later.includes("Hoy empieza una racha nueva") && later.includes("Tu mejor racha: 6 días"), later);
  const c = await open(fresh, 390);
  const first = await text(c);
  check("el alumno nuevo solo ve su ritmo", first.includes("Hoy empieza tu racha") && first.includes("su carácter pasa a tinta") && !/Para seguir|Tus palabras|semana pasada/.test(first), first);

  check("el saludo es el título grande y debajo va lo que toca", (await b.locator(".cla-head h1").innerText()) === "Hola, xuesheng" && (await b.locator("#today-title").innerText()) === "Tu clase de hoy");
  const jobs = [
    ...[[320, "light"], [390, "light"], [390, "dark"], [700, "light"], [1024, "light"], [1280, "light"], [1280, "dark"], [390, "light", "en"], [390, "light", "zh"]].map((v) => [weeks, "semanas", v]),
    ...[[320, "dark"], [390, "light"], [1280, "light"]].map((v) => [fresh, "nuevo", v]),
    ...[[390, "dark"], [1024, "light"]].map((v) => [back, "pausa", v]),
  ];
  for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map((j) => look(...j)));

  // Con la clase empezada: el saludo sigue arriba y debajo dice en qué parte va.
  const e = await open(weeks, 390);
  await e.getByRole("button", { name: "Empezar la clase" }).click();
  await e.waitForURL(/estudiante\/clase/);
  await e.context().close();
  const half = await open(weeks, 390);
  const head = (await half.locator(".cla-head").innerText()).replace(/\s+/g, " ");
  check("a medias: saludo, clase de hoy y en qué parte va", head.includes("Hola, xuesheng Tu clase de hoy Vas en"), head);
  // Un nombre largo no empuja la hoja ni descuadra las columnas.
  must(await db.from("profiles").update({ display_name: "María Fernanda de los Ángeles" }).eq("id", back.id));
  await Promise.all([look(weeks, "medias", [390, "light"]), look(weeks, "medias", [1280, "light"]), ...[320, 390, 1024, 1280].map((w) => look(back, "largo", [w, "light"]))]);
} finally {
  await browser.close();
  for (const id of people) await db.auth.admin.deleteUser(id);
}
console.log(failures.length ? `\n${failures.length} mal` : "\nTodo bien");
process.exit(failures.length ? 1 : 0);
