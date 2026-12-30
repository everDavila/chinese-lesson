// La ficha en hoja (D48) con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: «Explicar» y
// «Preguntar» como renglones. No gasta: 了 tiene matiz escrito y 跟 usa la explicación ya guardada (si no está, lo dice y se salta).
// Uso: node --env-file=.env.dev.local tests/scripts/ficha-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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
const AI = 345, WRITTEN = 108;
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order, nuance_es").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", [AI, WRITTEN]);
if (se) throw se;
const sense = (n) => senses.find((s) => s.catalog_source_order === n);
const { data: saved } = await db.from("word_question_answers").select("key").eq("source_order", AI).eq("question", "Explicar");
const email = `ficha-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const row = page.getByTestId("explain").getByRole("button").first();
  const shots = async (name) => {
    for (const [width, height] of [[360, 640], [390, 844], [1280, 800]]) {
      await page.setViewportSize({ width, height });
      for (const theme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme: theme });
        await page.waitForTimeout(400);
        check(`${name}: nada se sale a ${width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll(".fic *")].every((e) => e.getBoundingClientRect().right <= document.querySelector(".fic").getBoundingClientRect().right + 1)));
        if (out) await page.screenshot({ path: `${out}/${name}-${width}-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" });
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  for (const n of saved?.length ? [WRITTEN, AI] : [WRITTEN]) {
    const name = n === AI ? "explicar-ia" : "explicar-escrita";
    // La ficha del resultado: se pide ver la palabra, se sigue y se toca en la lista.
    await page.goto(`${base}/estudiante?repaso=estas&palabras=${sense(n).id}&ejercicio=escribir`);
    await page.locator(".esc-box [role=application] svg").first().waitFor();
    await page.getByRole("button", { name: "No me sale", exact: true }).click();
    await page.getByRole("button", { name: "Seguir", exact: true }).click();
    await page.getByRole("button", { name: "Terminar", exact: true }).click();
    await page.locator("button.fin-row").first().click();
    await row.waitFor();
    const place = await page.evaluate(() => [...document.querySelector(".fic").children].map((e) => (e.dataset.testid === "explain" ? "explicar" : e.querySelector(":scope > .fic-toggle, .cua-line") ? "frases" : e.tagName === "DETAILS" ? "apartado" : "palabra")).join());
    check(`${name}: va después de las frases y antes de los apartados`, /^palabra,frases(,frases)?,explicar(,apartado)+$/.test(place), place);
    const box = await row.boundingBox();
    check(`${name}: el renglón mide 48 px o más y es recto`, box.height >= 48 && (await row.evaluate((e) => getComputedStyle(e).borderRadius)) === "0px", box);
    await row.click();
    if (n === AI) await page.getByTestId("explain-answer").waitFor();
    const text = await page.getByTestId("explain").innerText();
    check(`${name}: se abre con su texto`, n === AI ? text.includes("puede equivocarse") : text.includes(sense(n).nuance_es.slice(0, 20)), text);
    check(`${name}: el matiz no sale dos veces`, (await page.locator(".fic summary").getByText("Matiz", { exact: true }).count()) === 0);
    await shots(name);
    await row.click();
    check(`${name}: se cierra`, (await row.getAttribute("aria-expanded")) === "false" && (await page.getByTestId("explain").innerText()).trim().length < 20);
  }
  if (!saved?.length) console.log("· Sin explicación de 跟 guardada: no se prueba la de la IA, para no gastar.");
  await page.locator(".fic summary", { hasText: "¿Tienes una duda sobre" }).click();
  await page.getByTestId("ask").locator("textarea").waitFor();
  await shots("preguntar");
  const { data: usage } = await db.from("word_question_usage").select("calls").eq("student_id", student);
  check("no se llamó a la IA", !usage?.[0]?.calls, usage);
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
