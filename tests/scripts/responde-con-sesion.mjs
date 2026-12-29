// «Responde» en Practicar con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: se elige el nivel,
// se guardan las ocho respuestas sin tocar el repaso, «Hacerlas otra vez» no guarda y lo fallado vuelve primero.
// Uso: node --env-file=.env.dev.local tests/scripts/responde-con-sesion.mjs [puerto=3096] [carpeta de capturas]
// Si aún no hay conversaciones revisadas, comprueba que el ejercicio no salga y termina.
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3096"}/es`;
const out = process.argv[3];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = existsSync(".env.local") && readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || !production || url === production) throw new Error("Esto escribe: solo desde el checkout principal, con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
// Los diálogos se leen de la carpeta del propio script: puede correr desde otra.
const { dialogues } = JSON.parse(readFileSync(new URL("../../contenido/dialogos/muestra.json", import.meta.url), "utf8"));
const reviewed = dialogues.filter((d) => d.status === "reviewed");
const zh = (l) => l.pieces.join("");
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const email = `responde-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name) => {
    if (!out) return;
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${out}/practicar-responde-390${theme === "dark" ? "-oscuro" : ""}-${name}.png`, style: "nextjs-portal { display: none }" });
    }
  };
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante`);
  await page.locator("#dim-aud").waitFor();
  const chip = page.getByRole("button", { name: /Responde/ });
  if (!reviewed.length) {
    check("sin conversaciones revisadas, «Responde» no sale en Practicar", (await chip.count()) === 0, await chip.count());
    await page.goto(`${base}/estudiante?ejercicio=responde&nivel=1`);
    await page.getByRole("heading", { name: "Todavía no hay conversaciones" }).waitFor();
    check("y por enlace directo lo dice", true);
  } else {
    await shot("practicar");
    const level = reviewed.at(-1).level;
    await chip.click();
    await page.getByRole("dialog").locator("label", { hasText: `HSK ${level}` }).click();
    await shot("hoja");
    await page.getByRole("button", { name: "Empezar" }).click();
    await page.waitForURL((u) => u.searchParams.get("ejercicio") === "responde" && u.searchParams.get("nivel") === String(level));
    const pool = reviewed.filter((d) => d.level === level);
    /** Contesta la tanda; `miss`: en qué respuestas (desde 0) falla. Devuelve las conversaciones, en orden. */
    const answerAll = async (miss) => {
      const seen = [];
      const total = Math.min(4, pool.length) * 2;
      for (let i = 0; i < total; i++) {
        const options = page.locator("main ul button");
        await options.first().waitFor();
        const texts = (await options.allInnerTexts()).map((t) => t.replace(/\s/g, ""));
        const d = pool.find((x) => x.turns[i % 2].options.every((o) => texts.includes(zh(o.line))));
        const turn = d.turns[i % 2];
        if (i % 2 === 0) seen.push(d.id);
        const right = texts.indexOf(zh(turn.options[turn.answer].line));
        await options.nth(miss.includes(i) ? (right + 1) % 3 : right).click();
        await page.getByText(miss.includes(i) ? "No era esa" : "¡Bien!", { exact: true }).waitFor();
        await page.getByRole("button", { name: /^(Seguir la conversación|Otra conversación|Terminar)$/ }).click();
      }
      await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
      return seen;
    };
    const rows = async (n) => {
      let data = [];
      for (let k = 0; k < 30 && data.length < n; k++) {
        await page.waitForTimeout(400);
        data = (await db.from("student_answers").select("item, hit, error_kind, sense_id, chosen, expected").eq("student_id", student).eq("exercise", "responde")).data ?? [];
      }
      return data;
    };
    const first = await answerAll([5]);
    const total = first.length * 2;
    await shot("final");
    const saved = await rows(total);
    check(`se guardan las ${total} respuestas, sin palabra`, saved.length === total && saved.every((r) => !r.sense_id), saved);
    const wrong = saved.filter((r) => !r.hit);
    check("el fallo dice qué eligió y cuál iba", wrong.length === 1 && wrong[0].item === `${first[2]}#2` && wrong[0].error_kind === "meaning" && wrong[0].chosen && wrong[0].expected, wrong);
    const words = await db.from("student_word_state").select("sense_id").eq("student_id", student);
    check("no toca el repaso de palabras", words.data?.length === 0, words);
    const time = await db.from("student_sessions").select("active_ms").eq("student_id", student);
    check("suma el tiempo a una sesión", time.data?.length === 1 && time.data[0].active_ms > 0, time);
    await page.getByRole("button", { name: "Hacerlas otra vez" }).click();
    await answerAll([]);
    await page.waitForTimeout(3000);
    check("«Hacerlas otra vez» no guarda", (await rows(total)).length === total);
    await page.goto(`${base}/estudiante?ejercicio=responde&nivel=${level}`);
    await page.locator("main ul button").first().waitFor();
    const again = await answerAll([]);
    check("la siguiente tanda empieza por la fallada", pool.length > 4 || again[0] === first[2], { first, again });
    // Un fallo de «Responde» no es de una palabra: Diagnóstico abre igual.
    await page.goto(`${base}/estudiante/perfil/diagnostico`);
    await page.locator("#diag-struggles").waitFor();
    check("Diagnóstico abre con respuestas de «Responde»", true);
  }
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
console.log(failures.length ? `CON FALLOS: ${failures.join("; ")}` : "TODO BIEN");
process.exit(failures.length ? 1 : 0);
