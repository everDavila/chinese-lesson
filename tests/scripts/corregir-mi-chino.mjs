// «Corregir mi chino» en /lab contra la base de DESARROLLO y DeepSeek real (tres frases, menos de USD 0,01).
// Alumno temporal que se borra. Comprueba avisos, sin conexión, corrección, reescritura, acierto, lo que se
// guarda (nunca la frase) y toma las capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/corregir-mi-chino.mjs [puerto=3063]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3063"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const batches = JSON.parse(readFileSync("contenido/tandas-hsk1.json", "utf8")).tandas.map((b) => b.palabras);
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
// Por pareja: una frase con error y una que está bien.
const SENTENCES = { "喝茶": ["我喝茶在家。", "我喜欢喝茶。"], "大学学习": ["我学习汉语在大学。", "我在大学学习汉语。"], "吃饭": ["我吃饭在家。", "我们一起吃饭吧。"], "喝水": ["我喝水在家。", "我想喝水。"], "吃苹果": ["我吃苹果在家。", "我喜欢吃苹果。"], "吃米饭": ["我吃米饭在家。", "我喜欢吃米饭。"], "读书": ["我读书在家。", "我喜欢读书。"] };
const keyOf = (w) => Object.keys(SENTENCES).find((k) => w.join("") === k || [...w].reverse().join("") === k);

const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words(hanzi)").eq("standard", "hsk-3.0").eq("level", 1);
if (le) throw le;
const idOf = new Map(levels.map((r) => [r.words.hanzi, r.sense_id]));
const email = `corregir-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const { error: seedError } = await db.from("student_word_state").insert([...batches[3], ...batches[7]].map((h) => ({ student_id: student, sense_id: idOf.get(h), skill: "recognize", stage: "seen", due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() })));
  if (seedError) throw seedError;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(25_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  const shot = async (name, scheme = "light") => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(dir, `corregir-${name}.png`) });
    await page.emulateMedia({ colorScheme: "light" });
  };
  const noOverflow = async (where) => check(`${where}: nada se sale a lo ancho`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

  await page.goto(`${base}/lab/corregir-mi-chino`);
  await page.getByText("Entra con tu cuenta").waitFor();
  check("sin sesión invita a entrar y no deja escribir", (await page.locator("#own-sentence").count()) === 0);

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/lab/corregir-mi-chino`);

  const field = page.locator("#own-sentence");
  const review = page.getByRole("button", { name: "Revisar", exact: true });
  const alert = page.locator("main [role=alert]");
  const position = () => page.getByText(/^\d \/ 5$/).innerText();
  await field.waitFor();
  await noOverflow("escribir");
  await shot("1-escribir-390");
  let wrongDone = false;
  let rightDone = 0;
  let used = [];
  for (let i = 1; i <= 5; i++) {
    await page.getByText(`${i} / 5`, { exact: true }).waitFor();
    const words = await page.locator("main ul li span.text-4xl").allInnerTexts();
    const key = keyOf(words);
    if (i === 1) check("las dos palabras son de lo que ya vio", words.length === 2 && words.every((w) => [...batches[3], ...batches[7]].includes(w)), words);
    if (i === 1) {
      await field.fill("wo he cha");
      await review.click();
      check("avisa si hay letras latinas", /caracteres chinos/.test(await alert.innerText()));
      await field.fill("你好");
      await review.click();
      check("avisa qué palabra falta", (await alert.innerText()).includes(`Falta usar ${words[0]}`), await alert.innerText());
    }
    if (!key) { await page.getByRole("button", { name: "Saltar" }).click(); continue; }
    const wrong = !wrongDone;
    const sentence = SENTENCES[key][wrong ? 0 : 1];
    await field.fill(sentence);
    if (wrong) {
      await ctx.setOffline(true);
      await review.click();
      await alert.waitFor();
      check("sin conexión lo dice y no pierde la frase", /No pude revisarla/.test(await alert.innerText()) && (await field.inputValue()) === sentence);
      await ctx.setOffline(false);
    }
    const t = Date.now();
    await review.click();
    await page.getByText(wrong ? "Hay algo que corregir" : "¡Bien!", { exact: true }).waitFor();
    console.log(`   ${sentence} · ${((Date.now() - t) / 1000).toFixed(1)} s`);
    used.push(sentence);
    if (!wrong) {
      rightDone++;
      if (rightDone === 1) { await noOverflow("bien"); await shot("4-bien-390"); }
      await page.getByRole("button", { name: /Siguiente|Terminar/ }).click();
      continue;
    }
    wrongDone = true;
    const corrected = await page.locator("main p.font-hanzi").last().innerText();
    console.log(`   corregida: ${corrected} · ${(await page.locator("main ul").last().innerText()).replace(/\n/g, " / ")}`);
    const reason = await page.locator("main ul").last().boundingBox();
    const panel = await page.locator("div[role=status]").last().boundingBox();
    check("el motivo se lee sin bajar la pantalla", reason.y + reason.height <= panel.y, { reason, panel });
    await noOverflow("corrección");
    await shot("2-correccion-390");
    await shot("2-correccion-390-oscuro", "dark");
    await page.getByRole("button", { name: "Escríbela de nuevo" }).click();
    check("al reescribir, la corregida no se ve", !(await page.locator("main").first().innerText()).includes(corrected.replace("。", "")));
    await page.locator("#own-again").fill(sentence);
    await page.getByRole("button", { name: "Comprobar" }).click();
    check("si repite el error, lo dice", /Todavía no/.test(await alert.innerText()));
    await shot("3-reescribir-390");
    await page.locator("#own-again").fill(corrected.replace("。", ""));
    await page.getByRole("button", { name: "Comprobar" }).click();
    await page.getByText("¡Ahora sí!").waitFor();
    check("bien reescrita, aunque falte el punto", true);
    await page.getByRole("button", { name: /Siguiente|Terminar/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  check("el resumen cuenta bien", (await page.locator("main").first().innerText()).includes(rightDone ? `${used.length} frases tuyas: ${rightDone} bien a la primera y 1 con corrección` : "1 frase tuya: 1 con corrección"), await page.locator("main").first().innerText());
  await shot("5-final-390");
  await page.waitForTimeout(1500);
  const { data: rows } = await db.from("student_answers").select("*").eq("student_id", student).order("at");
  check("guarda una respuesta por frase revisada", rows.length === used.length && rows.every((r) => r.exercise === "corregir" && r.sense_id), rows);
  check("el error queda con su punto y su tipo", rows[0] && !rows[0].hit && rows[0].item === "zai-lugar" && rows[0].error_kind === "order", rows[0]);
  check("ninguna frase queda guardada", !used.some((s) => JSON.stringify(rows).includes(s.replace("。", ""))));
  const { data: usage } = await db.from("correction_ai_usage").select("calls").eq("student_id", student);
  check("cuenta una llamada por frase", usage?.[0]?.calls === used.length, usage);
  await page.getByRole("button", { name: "Otras 5 frases" }).click();
  await page.getByText("1 / 5", { exact: true }).waitFor();
  check("«Otras 5 frases» empieza de cero", true);
  await page.goto(`${base}/estudiante/perfil/diagnostico`);
  const section = page.locator("section[aria-labelledby=diag-struggles]");
  await section.waitFor();
  const text = (await section.innerText()).replace(/\s+/g, " ");
  check("«Lo que te cuesta» dice el punto y el ejercicio", text.includes("在 + lugar + verbo") && text.includes("Corregir mi chino"), text);
  for (const l of [2, 3]) {
    await page.goto(`${base}/lab/corregir-mi-chino?nivel=${l}`);
    await field.waitFor();
    check(`HSK ${l} abre con dos palabras`, (await page.locator("main ul li span.text-4xl").count()) === 2);
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
