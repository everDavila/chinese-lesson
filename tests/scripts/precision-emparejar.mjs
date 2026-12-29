// «Acierto al reconocer» (Perfil y Diagnóstico) contra la base de DESARROLLO: los fallos de Emparejar no cuentan,
// porque sus aciertos no quedan como intento. Crea un alumno temporal con 8 tarjetas (7 bien) y 6 fallos de Emparejar,
// mira las dos pantallas y al final borra al alumno. Antes del arreglo salía 50 %; ahora, 88 %.
// Uso (con un servidor contra desarrollo en marcha):
//   node --env-file=.env.dev.local tests/scripts/precision-emparejar.mjs <puerto> <antes|despues> [carpeta-de-salida]
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3082", when = "despues", out = "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-28"] = process.argv.slice(2);
const want = when === "antes" ? "50 %" : "88 %";
const base = `http://localhost:${port}/es`;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
let failed = false;
const check = (ok, text) => { console.log(ok ? "✓" : "✗", text); if (!ok) failed = true; };
const email = `precision-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { data: senses, error: e1 } = await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).not("sense_id", "is", null).order("source_order").limit(14);
  if (e1) throw e1;
  const row = (i, more) => ({ student_id: student, sense_id: senses[i].sense_id, skill: "recognize", exercise: "card", at: new Date(Date.now() - (i + 1) * 3600_000).toISOString(), ...more });
  const { error: e2 } = await db.from("student_events").insert([
    ...Array.from({ length: 8 }, (_, i) => row(i, { outcome: i ? "correct" : "wrong", rating: i ? 3 : 2, mistakes: 0 })),
    ...Array.from({ length: 6 }, (_, i) => row(8 + i, { outcome: "wrong", rating: null, mistakes: 1 })),
  ]);
  if (e2) throw e2;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  for (const [name, path] of [["diagnostico", "/estudiante/perfil/diagnostico"], ["perfil", "/estudiante/perfil"]]) {
    await page.goto(base + path);
    const line = page.getByRole("listitem").filter({ hasText: "Acierto al reconocer" }).last();
    await line.waitFor();
    const text = (await line.innerText()).replace(/\s+/g, " ");
    check(text.includes(want), `${name}: ${text}`);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator(".profile-copper").filter({ has: line }).last().screenshot({ path: `${out}/precision-${name}-390-${when}.png` });
  }
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check(!gone, "alumno temporal borrado");
}
console.log(failed ? "HAY FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
