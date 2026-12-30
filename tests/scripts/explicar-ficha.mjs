// «Explicar» bajo las frases de la ficha, contra la base de DESARROLLO y con DeepSeek real (una explicación, menos de
// USD 0,01). Dos alumnos temporales que se borran: el segundo no debe gastar. Capturas a 390 y 1280 px, claro y oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/explicar-ficha.mjs [puerto=3082] [antes]
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3082", phase = ""] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local, desde el checkout principal.");
const dir = path.resolve("bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
/** 跟 no tiene matiz (IA); 了 sí (ya escrito). */
const AI = 345, WRITTEN = 108;
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order, nuance_es").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", [AI, WRITTEN]);
if (se) throw se;
const sense = (n) => senses.find((s) => s.catalog_source_order === n);
const users = [];
const browser = await chromium.launch();
const student = async () => {
  const email = `explicar-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
  if (error) throw error;
  users.push(data.user.id);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  return { page, calls: async () => (await db.from("word_question_usage").select("calls").eq("student_id", data.user.id)).data?.[0]?.calls ?? 0 };
};
const shots = async (page, name, target) => {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const theme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(600); // el cambio de tema es gradual
      await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
      check(`${name}: nada se sale a ${width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: path.join(dir, `explicar-${name}-${width}${theme === "dark" ? "-oscuro" : ""}.png`) });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
};
const word = (n) => `${base}/estudiante/palabra/${sense(n).id}`;
const button = (page) => page.getByTestId("explain").getByRole("button").first();
const answer = (page) => page.getByTestId("explain-answer");
try {
  const a = await student();
  await a.page.goto(word(AI));
  if (phase === "antes") await shots(a.page, "0-antes", a.page.getByTestId("card-examples"));
  else {
    // Solo se borra lo que esta prueba guarda en la base de desarrollo.
    await db.from("word_question_answers").delete().eq("source_order", AI).eq("question", "Explicar");
    await button(a.page).waitFor();
    await shots(a.page, "1-boton", a.page.getByTestId("card-examples"));
    await a.page.context().setOffline(true);
    await button(a.page).click();
    await a.page.getByText("No pude explicarla ahora").waitFor();
    await a.page.context().setOffline(false);
    let t = Date.now();
    await button(a.page).click();
    await answer(a.page).waitFor();
    const first = await answer(a.page).innerText();
    console.log(`   primera: ${((Date.now() - t) / 1000).toFixed(1)} s · ${first.replace(/\n+/g, " / ")}`);
    const saved = !first.includes("no está segura");
    check("avisa que es de IA y cuenta una llamada", first.includes("puede equivocarse") && (await a.calls()) === 1, await a.calls());
    await shots(a.page, "2-respuesta", answer(a.page));
    await button(a.page).click();
    check("se puede ocultar", (await answer(a.page).count()) === 0);
    await button(a.page).click();
    check("volver a abrirla no gasta", (await answer(a.page).count()) === 1 && (await a.calls()) === 1);

    const b = await student();
    await b.page.goto(word(AI));
    t = Date.now();
    await button(b.page).click();
    await answer(b.page).waitFor();
    console.log(`   segundo alumno: ${((Date.now() - t) / 1000).toFixed(1)} s`);
    if (saved) check("el segundo alumno recibe la misma sin gastar", (await answer(b.page).innerText()) === first && (await b.calls()) === 0, await b.calls());
    else console.log("   sin comprobar el caché: salió la respuesta rápida, que no se guarda");
    const { data: rows } = await db.from("word_question_answers").select("*").eq("source_order", AI).eq("question", "Explicar");
    check("queda guardada una vez y sin decir de quién", !saved || (rows.length === 1 && !users.some((u) => JSON.stringify(rows).includes(u))), rows);

    const before = await b.calls();
    await b.page.goto(word(WRITTEN));
    await button(b.page).click();
    check("con matiz escrito sale ese, sin IA", (await b.page.getByTestId("explain").innerText()).includes(sense(WRITTEN).nuance_es.slice(0, 20)) && (await b.calls()) === before);
    check("el matiz no sale dos veces", (await b.page.locator("main").getByText("Matiz", { exact: true }).count()) === 0);
    await shots(b.page, "3-matiz", b.page.getByTestId("explain"));

    // «Repasar» y «Estudiar»: las otras dos fichas.
    await b.page.goto(`${base}/estudiante?repaso=estas&palabras=${sense(AI).id}&ejercicio=tarjeta`);
    await b.page.getByRole("button", { name: "Mostrar respuesta" }).locator("visible=true").click();
    await b.page.getByRole("button", { name: "Ver la ficha completa" }).click();
    await button(b.page).click();
    await answer(b.page).waitFor();
    check("en «Repasar» también sale, sin gastar", !saved || (await b.calls()) === before);
    await shots(b.page, "4-repasar", answer(b.page));
    await answer(b.page).getByRole("button", { name: /^Reportar/ }).click();
    await b.page.getByRole("dialog").getByRole("textbox").pressSequentially("1234");
    check("escribir números en el reporte no valora la palabra", (await b.page.getByRole("dialog").getByRole("textbox").inputValue()) === "1234" && (await answer(b.page).count()) === 1);
    await b.page.goto(`${base}/estudiante?fuente=hsk-1&n=5&ejercicio=estudiar`);
    await b.page.getByRole("heading", { name: /^Conoce la palabra 1/ }).waitFor();
    check("en «Estudiar» está el botón", (await button(b.page).count()) === 1);
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  for (const id of users) check("alumno temporal borrado", !(await db.auth.admin.deleteUser(id)).error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
