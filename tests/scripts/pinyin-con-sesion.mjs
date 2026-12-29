// «Pinyin» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: las palabras de una tanda de HSK 1 y
// de HSK 2, bien, con el tono mal y con las letras mal, y cada respuesta guardada con su tipo de fallo.
// Uso: node --env-file=.env.dev.local tests/scripts/pinyin-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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

const { data: levels, error: le } = await db.from("word_levels").select("senses(pinyin), words(hanzi)").eq("standard", "hsk-3.0").in("level", [1, 2]);
if (le) throw le;
const readings = new Map();
for (const r of levels) readings.set(r.words.hanzi, [...(readings.get(r.words.hanzi) ?? []), r.senses?.pinyin].filter(Boolean));
const email = `pinyin-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
const bare = (s) => s.normalize("NFD").replace(/u\u0308/g, "v").replace(/[\u0300-\u036f]/g, "").split("/")[0];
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
  for (const level of [1, 2]) {
    await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=10&ejercicio=pinyin`);
    const total = Number((await page.getByText(/^1 \/ \d+$/).textContent()).split("/")[1]);
    for (let i = 0; i < total; i++) {
      const input = page.locator("#pinyin-answer");
      await input.waitFor();
      const hanzi = (await page.locator(".pin-word .cua-row").textContent()).trim();
      const pinyin = readings.get(hanzi)?.[0] ?? "";
      const want = ["bien", "tono", "letras"][i % 3];
      // Sin tonos falla por el tono, salvo que la palabra no lleve ninguno.
      await page.keyboard.type(want === "bien" ? pinyin.split("/")[0] : want === "tono" ? bare(pinyin) : "xo1");
      await page.keyboard.press("Enter");
      const title = await page.getByRole("status").textContent();
      const why = await page.locator(".pin-why p").textContent();
      rows.push({ hanzi, want, hit: title.includes("¡Bien!"), tone: title.includes("Casi: el tono"), why });
      console.log(`   ${want.padEnd(6)} ${hanzi} ${pinyin} | ${title.replace(/Siguiente|Terminar|Incorrecto\. /g, "")} | ${why}`);
      if (out && level === 2 && i === 1) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/pinyin-sesion-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  }
  check("lo bien escrito se acierta", rows.filter((r) => r.want === "bien").every((r) => r.hit), rows.filter((r) => r.want === "bien" && !r.hit));
  check("sin tonos sale «Casi: el tono»", rows.filter((r) => r.want === "tono").every((r) => r.tone || r.hit), rows.filter((r) => r.want === "tono" && !r.tone));
  check("otras letras fallan y dicen cuál es", rows.filter((r) => r.want === "letras").every((r) => !r.hit && /se escribe|Falta/.test(r.why)), rows.filter((r) => r.want === "letras"));
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < rows.length; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, error_kind, chosen").eq("student_id", student).eq("exercise", "pinyin")).data ?? [];
  }
  check("quedan guardadas todas las respuestas", saved.length === rows.length, saved.length);
  check("con su acierto y su tipo de fallo", saved.filter((r) => r.hit).length === rows.filter((r) => r.hit).length && saved.filter((r) => r.error_kind === "tone").length === rows.filter((r) => r.tone).length, saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
