// «Teclear» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: veinte palabras de HSK 1 a 3 con el
// pinyin mal. Comprueba que se sigue con los caracteres, qué se explica y que se guarda una sola respuesta por palabra.
// Uso: node --env-file=.env.dev.local tests/scripts/teclear-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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

const email = `teclear-${crypto.randomUUID()}@example.com`;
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
  const rows = [];
  const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
  const input = page.locator("#type-word-answer");
  const chars = page.locator(".tec-chars button");
  // Escribe lo que se le da y elige el último carácter de cada paso.
  const answer = async (text) => {
    await input.fill(text);
    await input.press("Enter");
    await page.locator("p.tec-line").waitFor();
    while (await chars.count()) await chars.last().click();
    await page.locator(".tec-why").waitFor();
    return {
      word: (await page.locator(".tec-gap .cua-cell").allInnerTexts()).map((t) => t.trim()).join(""),
      hit: (await page.locator("[role=status] p").innerText()).includes("¡Bien!"),
      why: (await page.locator(".tec-why").innerText()).replace(/\s+/g, " "),
    };
  };
  const ready = async () => {
    await input.waitFor();
    await page.waitForFunction(() => Object.keys(document.querySelector("#type-word-answer") ?? {}).some((k) => k.startsWith("__react")));
  };
  for (const [level, n] of [[1, 10], [2, 5], [3, 5]]) {
    await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=${n}&ejercicio=teclear`);
    await ready();
    if (out) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/teclear-sesion-${level}-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
    for (let last = false; !last;) {
      const r = await answer("xo");
      rows.push(r);
      console.log(`   ${r.word} | ${r.why}`);
      last = (await next.textContent()) === "Terminar";
      await next.click();
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  }
  check("veinte palabras", rows.length === 20, rows.length);
  check("con el pinyin mal, ninguna cuenta como acierto y todas dicen cómo era", rows.every((r) => !r.hit && /Escribiste|Faltó/.test(r.why)), rows);
  check("ningún carácter elegido queda sin su lectura", rows.every((r) => !/Elegiste \p{Script=Han}/u.test(r.why)), rows.filter((r) => /Elegiste \p{Script=Han}/u.test(r.why)));
  let saved = [];
  const load = async () => (saved = (await db.from("student_answers").select("hit, sense_id").eq("student_id", student).eq("exercise", "teclear")).data ?? []);
  for (let k = 0; k < 40 && saved.length < rows.length; k++) { await page.waitForTimeout(500); await load(); }
  await page.waitForTimeout(1500);
  await load();
  check("una sola respuesta por palabra, aunque se siga con los caracteres", saved.length === rows.length && saved.every((s) => !s.hit), [saved.length, rows.length]);
  await page.getByRole("button", { name: /^Reforzar/ }).click();
  await ready();
  await answer("xo");
  await page.waitForTimeout(1500);
  await load();
  check("reforzar no guarda otra respuesta", saved.length === rows.length, saved.length);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
