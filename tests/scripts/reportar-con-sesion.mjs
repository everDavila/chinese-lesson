// «Reportar» en Escribir, Frases y Teclear, contra la base de DESARROLLO y con un alumno temporal que se borra (sus
// reportes se van con él): la bandera sale al corregir, el diálogo trae sus motivos y el reporte llega completo.
// Uso: node --env-file=.env.dev.local tests/scripts/reportar-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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

const email = `reportar-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();

/** Cada ejercicio: cómo se llega a la corrección y qué motivo se elige. */
const EXERCISES = {
  escribir: { reason: "also_valid", label: "Lo escribí bien y lo marcó mal", solve: async (page) => {
    await page.locator(".esc-box [role=application] svg").first().waitFor();
    await page.getByRole("button", { name: "No me sale" }).click();
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
  } },
  frases: { reason: "wrong_answer", label: "La respuesta correcta está mal", solve: async (page) => {
    await page.locator(".voz-drop").waitFor();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.locator(".cua-opt").first().click();
  } },
  teclear: { reason: "bad_question", label: "La pregunta está mal", solve: async (page) => {
    const input = page.locator("#type-word-answer");
    await input.waitFor();
    await page.waitForFunction(() => Object.keys(document.querySelector("#type-word-answer") ?? {}).some((k) => k.startsWith("__react")));
    await input.fill("xo");
    await input.press("Enter");
    await page.locator("p.tec-line").waitFor();
    while (await page.locator(".tec-chars button").count()) await page.locator(".tec-chars button").last().click();
  } },
};

try {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
  const first = await context.newPage();
  await first.goto(`${base}/login`);
  await first.locator("input[type=email]").fill(email);
  await first.locator("input[type=password]").fill(password);
  await first.locator("input[type=password]").press("Enter");
  await first.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 60_000 });

  await Promise.all(Object.entries(EXERCISES).map(async ([exercise, { reason, label, solve }]) => {
    const page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => check(`${exercise}: sin errores de página`, false, e.message));
    await page.goto(`${base}/estudiante?fuente=hsk-1&n=5&ejercicio=${exercise}`);
    await solve(page);
    const flag = page.getByRole("button", { name: "Reportar un problema con esta pregunta" });
    await flag.waitFor();
    check(`${exercise}: el foco no cae en la bandera`, !(await flag.evaluate((e) => e === document.activeElement)));
    const cut = await page.evaluate(() => { const p = document.querySelector(".sticky.bottom-0 p"); return p.scrollHeight > 80 || document.documentElement.scrollWidth > innerWidth; });
    check(`${exercise}: el panel cabe a 360 px`, !cut);
    if (out) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/reportar-${exercise}-360-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
    await flag.click();
    const dialog = page.getByTestId("report-dialog");
    await dialog.getByText(label, { exact: true }).click();
    if (out) { await page.waitForTimeout(300); await page.screenshot({ path: `${out}/reportar-${exercise}-dialogo.png`, style: "nextjs-portal { display: none }" }); }
    await dialog.getByRole("button", { name: "Enviar" }).click();
    await dialog.getByText("Gracias, lo revisamos.").waitFor();
    await dialog.waitFor({ state: "detached" });
    const { data } = await db.from("content_reports").select("item_id, question, expected, answer, correct, reason").eq("user_id", student).eq("exercise", exercise);
    const r = data?.[0];
    console.log("  ", exercise, JSON.stringify(r));
    check(`${exercise}: llega un reporte completo`, data?.length === 1 && r.reason === reason && r.question && r.expected && r.answer && /^[0-9a-f-]{36}$/.test(r.item_id), data);
    await page.getByRole("button", { name: "Siguiente", exact: true }).click();
    check(`${exercise}: la práctica sigue`, true);
  }));
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
