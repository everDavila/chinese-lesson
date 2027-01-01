// Captura Inicio entero, contra la base de DESARROLLO, con un alumno temporal que se borra: uno que lleva semanas
// (racha, semana pasada, colección a medias, palabras difíciles) y uno nuevo.
// Uso: node --env-file=.env.dev.local tests/scripts/inicio-completo.mjs [puerto=3096] [nombre=antes]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3096"}/es`;
const tag = process.argv[3] ?? "antes";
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

const browser = await chromium.launch();
const people = [];
async function shots(kind, seed) {
  const email = `inicio-todo-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
  if (error) throw error;
  people.push(data.user.id);
  await seed(data.user.id);
  const first = await browser.newContext();
  const login = await first.newPage();
  await login.goto(`${base}/login`);
  await login.locator("input[type=email]").fill(email);
  await login.locator("input[type=password]").fill(password);
  await login.locator("input[type=password]").press("Enter");
  await login.waitForURL((u) => !u.pathname.endsWith("/login"));
  const storageState = await first.storageState();
  await Promise.all([[390, 844, "light"], [1280, 900, "light"], [390, 844, "dark"]].map(async ([width, height, colorScheme]) => {
    const page = await (await browser.newContext({ storageState, viewport: { width, height }, deviceScaleFactor: 2, colorScheme, reducedMotion: "reduce" })).newPage();
    await page.goto(base);
    await page.locator("[data-recalc=false]").waitFor();
    await page.waitForTimeout(600);
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
    console.log(kind, width, colorScheme, "alto", size[1], size[0] > width ? "SE DESBORDA" : "");
    await page.screenshot({ fullPage: true, path: path.join(dir, `inicio-completo-${tag}-${kind}-${width}${colorScheme === "dark" ? "-oscuro" : ""}.png`) });
  }));
}
try {
  await shots("nuevo", async () => {});
  await shots("semanas", async (student_id) => {
    must(await db.from("student_settings").insert({ student_id, start_level: 1, class_minutes: 30 }));
    must(await db.from("student_word_state").insert(theme.ids.slice(0, 26).map((sense_id, i) => ({ student_id, sense_id, skill: "recognize", stage: i < 9 ? "mastered" : i % 5 ? "seen" : "fragile", due_at: ago(i >= 9 && i < 21 ? 1 : -4), updated_at: ago(1) }))));
    must(await db.from("student_events").insert(theme.ids.slice(0, 26).flatMap((sense_id, i) => [3, 2, 1].map((n) => ({ student_id, sense_id, skill: "recognize", exercise: "elegir", outcome: i >= 20 && n < 3 ? "wrong" : "correct", mistakes: 0, at: ago(n + i / 100) })))));
    must(await db.from("student_sessions").insert([[0, 8], [1, 22], [2, 31], [4, 12], [5, 18], [6, 25], [7, 30], [8, 20], [9, 15], [10, 24]].map(([n, m]) => ({ student_id, started_at: ago(n + 0.01), active_ms: m * 60_000 }))));
  });
} finally {
  await browser.close();
  for (const id of people) await db.auth.admin.deleteUser(id);
}
