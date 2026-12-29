// «Frases» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: diez palabras de HSK 1, cinco de
// HSK 2 y cinco de HSK 3, una bien y una mal. Comprueba la comparación, qué se guarda y que reforzar no guarda de más.
// Uso: node --env-file=.env.dev.local tests/scripts/frases-con-sesion.mjs [puerto=3096] [carpeta de capturas]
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

const email = `frases-${crypto.randomUUID()}@example.com`;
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
  const options = page.locator(".cua-opt");
  const heard = (k) => page.locator(".oir-phrase").nth(k).locator(".oir-zh").innerText();
  // Se prueba la primera; de ahí se sabe si era la buena.
  const answer = async (want) => {
    await page.locator(".voz-drop").waitFor();
    const all = await options.locator(".cua-main").allInnerTexts();
    await options.nth(want % all.length).click();
    await page.locator(".oir-phrase").first().waitFor();
    const hit = !(await page.locator(".cua-opt[data-state=wrong]").count());
    const right = await page.locator(".cua-opt[data-state=right] .cua-main").innerText();
    const panel = (await page.locator("[role=status] p").innerText()).replace(/\s+/g, " ");
    return { hit, right, panel, sounded: await heard(0), chose: hit ? "" : await heard(1) };
  };
  for (const [level, n] of [[1, 10], [2, 5], [3, 5]]) {
    await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=${n}&ejercicio=frases`);
    await page.locator(".voz-drop").waitFor();
    await page.waitForLoadState("networkidle").catch(() => {});
    if (out) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(300); await page.screenshot({ path: `${out}/frases-sesion-${level}-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
    for (let i = 0, last = false; !last; i++) {
      const r = await answer(i);
      rows.push(r);
      console.log(`   ${r.hit ? "bien " : "fallo"} ${r.sounded}${r.chose && ` / ${r.chose}`} | ${r.right} | ${r.panel}`);
      last = (await next.textContent()) === "Terminar";
      await next.click();
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  }
  check("veinte frases", rows.length === 20, rows.length);
  check("al fallar, dos frases distintas; el panel nunca queda vacío", rows.every((r) => r.hit ? r.panel.includes("¡Bien!") : r.chose && r.chose !== r.sounded && /La clave: .+ es «.+»\.|No era esa/.test(r.panel)), rows);
  let saved = [];
  const load = async () => (saved = (await db.from("student_answers").select("hit, sense_id").eq("student_id", student).eq("exercise", "frases")).data ?? []);
  for (let k = 0; k < 40 && saved.length < rows.length; k++) { await page.waitForTimeout(500); await load(); }
  check("se guarda una respuesta por frase, con sus aciertos", saved.length === rows.length && saved.filter((s) => s.hit).length === rows.filter((r) => r.hit).length, [saved.length, rows.length]);
  const again = page.getByRole("button", { name: /^Reforzar/ });
  if (await again.count()) {
    await again.click();
    await answer(0);
    await page.waitForTimeout(1500);
    await load();
    check("reforzar no guarda otra respuesta", saved.length === rows.length, saved.length);
  }
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
