// La entrada de «Practicar» (D52) con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: la hoja en
// siete tamaños, qué queda a la vista, la hoja de elegir palabras y a qué dirección lleva cada botón. Con WEBKIT=1, en el motor de Safari.
// Uso: node --env-file=.env.dev.local tests/scripts/entrada-practicar.mjs [puerto=3096] [carpeta de capturas]
import { mkdirSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium, webkit } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const base = `http://localhost:${port}`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { if (!ok) { failures.push(name); console.log(`✗ ${name}: ${JSON.stringify(detail)}`); } else if (!process.env.QUIET) console.log(`✓ ${name}`); };
const must = ({ data, error }) => { if (error) throw error; return data; };
const now = Date.now();
const day = 86_400_000;
const student = async (seed) => {
  const email = `entrada-${crypto.randomUUID()}@example.com`;
  const password = crypto.randomUUID();
  const { user } = must(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } }));
  try { await seed?.(user.id); } catch (e) { await db.auth.admin.deleteUser(user.id); throw e; }
  return { id: user.id, email, password };
};
const senses = must(await db.from("word_levels").select("sense_id").eq("standard", "hsk-3.0").eq("level", 1).limit(60)).map((r) => r.sense_id);
const state = (id, sense_id, skill, due, stage = "seen") => ({ student_id: id, sense_id, skill, stage, interval_days: 1, due_at: new Date(now + due).toISOString() });
// Uno con repasos, escritura y errores; otro sin nada.
const full = await student(async (id) => {
  must(await db.from("student_word_state").insert([...senses.map((s, i) => state(id, s, "recognize", i < 12 ? -day : 5 * day)), ...senses.slice(10, 13).map((s) => state(id, s, "write", -day))]));
  must(await db.from("student_answers").insert(senses.slice(0, 6).map((s) => ({ student_id: id, exercise: "elegir", sense_id: s, item: null, hit: false, error_kind: "word", at: new Date(now - 2 * day).toISOString() }))));
});
const fresh = await student();
const browser = await (process.env.WEBKIT ? webkit : chromium).launch();
try {
  const login = async (who, options) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", colorScheme: "light", ...options });
    const page = await ctx.newPage();
    page.setDefaultTimeout(40_000);
    // Safari avisa cuando la prueba navega y corta una carga a medias; quieta en la página no pasa.
    page.on("pageerror", (e) => (process.env.WEBKIT && /Load failed|original-stack-frames|access control checks|\[object Event\]/.test(e.message)) || check("sin errores de página", false, e.message));
    await page.goto(`${base}/es/login`);
    await page.locator("input[type=email]").fill(who.email);
    await page.locator("input[type=password]").fill(who.password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    return page;
  };
  const enter = async (page, lang = "es", query = "") => {
    await page.goto(`${base}/${lang}/estudiante${query}`);
    await page.locator(".pra-top:has(img)").waitFor();
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForFunction(() => Object.keys(document.querySelector("button.pra-cell") ?? {}).some((k) => k.startsWith("__reactProps")));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => { const i = document.querySelector("img.pra-xm, .pra-xm img"); return i?.complete && i.naturalWidth > 0; });
    await page.waitForTimeout(400);
  };
  const shot = (page, name) => out && page.screenshot({ path: `${out}/${name}.png` });
  /** Lo que se sale, se corta o queda chico. */
  const flaws = (page) => page.evaluate(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth) bad.push("la página se sale a lo ancho");
    for (const e of document.querySelectorAll(".pra-side h2, .pra-side p, .pra-name, .pra-go, .pra-big, .pal b, .pal label, .pal-line > span, .pal button")) {
      if (!e.offsetWidth || e.querySelector(".sr-only") && e.classList.contains("pra-name") && e.scrollWidth <= e.clientWidth + 1) continue;
      if (getComputedStyle(e).display !== "inline" && e.scrollWidth > e.clientWidth + 1) bad.push(`cortado: ${e.textContent.slice(0, 30)}`);
    }
    for (const e of document.querySelectorAll(".pra-cell, .pra-go, .pra-foot a, .pal button, .pal label")) if (e.tagName !== "SPAN" && e.offsetHeight && e.offsetHeight < 44) bad.push(`bajo (${e.offsetHeight}): ${e.textContent.slice(0, 30)}`);
    return bad;
  });
  const red = (page, scope) => page.evaluate((s) => {
    const probe = Object.assign(document.createElement("i"), { style: "background:var(--primary)" });
    document.body.append(probe);
    const primary = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll(`${s} *`)].filter((e) => e.offsetWidth && getComputedStyle(e).backgroundColor === primary).map((e) => e.textContent.slice(0, 40));
  }, scope);
  // Cuántos ejercicios se ven enteros sin desplazar, por encima de la barra de abajo.
  const inView = (page) => page.evaluate(() => [...document.querySelectorAll(".pra-row:not(.pra-words) button.pra-cell")].filter((b) => {
    const r = b.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.bottom - 3)?.closest("button.pra-cell") === b;
  }).length);

  const size = async (w, h, theme = "light", lang = "es") => {
    const id = `${w}×${h}${theme === "dark" ? " oscuro" : ""}${lang === "es" ? "" : ` ${lang}`}`, file = id.replace(/[× ]/g, "-");
    const page = await login(full, { viewport: { width: w, height: h }, colorScheme: theme, deviceScaleFactor: w < 700 ? 2 : 1, isMobile: w < 700, hasTouch: w < 700 });
    await enter(page, lang);
    await shot(page, file);
    check(`${id}: nada se sale ni se corta`, !(await flaws(page)).length, await flaws(page));
    check(`${id}: un solo rojo`, (await red(page, "main")).length === 1, await red(page, "main"));
    const go = await page.locator(".pra-go").first().evaluate((e) => document.elementFromPoint(e.getBoundingClientRect().x + 20, e.getBoundingClientRect().bottom - 4)?.closest(".pra-go") === e);
    check(`${id}: se empieza a repasar sin desplazar`, go);
    const total = await page.locator(".pra-row:not(.pra-words) button.pra-cell").count(), seen = await inView(page);
    console.log(`  ${id}: ${seen} de ${total} ejercicios a la vista`);
    if (h >= 844 || w >= 1280) check(`${id}: todos los ejercicios a la vista`, seen === total, seen);
    await page.locator(".pra-row").nth(1).locator("button").first().click();
    await page.locator(".pal-op .pal-bar").first().waitFor();
    await page.waitForTimeout(250);
    await shot(page, `${file}-hoja`);
    check(`${id}: hoja, nada se corta`, !(await flaws(page)).length, await flaws(page));
    check(`${id}: hoja, un solo rojo`, (await red(page, "[role=dialog]")).length === 1, await red(page, "[role=dialog]"));
    check(`${id}: hoja, cantidad y «Empezar» a la vista`, await page.evaluate(() => [".pal-seg", ".pal-foot button"].every((s) => { const r = document.querySelector(s).getBoundingClientRect(); return document.elementFromPoint(r.x + 20, r.bottom - 5)?.closest(s); })));
    const height = () => page.locator("[role=dialog]").evaluate((e) => e.offsetHeight);
    const before = await height();
    for (const n of [1, 2, 3]) {
      await page.locator(".pal-tabs label").nth(n).click();
      await page.waitForTimeout(150);
      await shot(page, `${file}-hoja-${n}`);
      check(`${id}: pestaña ${n}, nada se corta`, !(await flaws(page)).length, (await flaws(page)).slice(0, 5));
      const gap = Math.abs((await height()) - before);
      check(`${id}: pestaña ${n}, la hoja no salta`, gap <= 1, gap);
    }
    await page.context().close();
  };
  const paths = async () => {
    const page = await login(full, { viewport: { width: 390, height: 844 } });
    await enter(page);
    const hrefs = await page.locator(".pra-go").evaluateAll((l) => l.map((e) => [e.textContent, new URL(e.href).search]));
    check("arriba: 13 palabras distintas y sus tres botones", (await page.locator("h1").innerText()).includes("Te tocan 13 palabras") && JSON.stringify(hrefs) === JSON.stringify([["Con tarjetas · 12", "?repaso=1&ejercicio=tarjeta"], ["Escribir · 3", "?repaso=1&ejercicio=escribir"], ["Mis errores · 6", "?repaso=errores"]]), [await page.locator("h1").innerText(), hrefs]);
    const sheet = page.getByRole("dialog");
    const start = async (text, want) => {
      await sheet.getByRole("button", { name: text }).click();
      const ok = await page.waitForURL((u) => u.search === want, { timeout: 30_000 }).then(() => true, () => false);
      check(`«${text}» lleva a ${want}`, ok, page.url());
    };
    await page.getByRole("button", { name: /^Escuchar/ }).click();
    await sheet.getByText("60 de 300 vistas").waitFor();
    await sheet.getByText("40", { exact: true }).click();
    await sheet.getByText("Sin palabras nuevas").click();
    await start(/^Empezar · 40 palabras/, "?fuente=hsk-1&n=40&ejercicio=escuchar&nuevas=no");
    await enter(page);
    await page.getByRole("button", { name: /^Elegir/ }).click();
    await start("Mejor repaso con tarjetas las que ya vi", "?fuente=hsk-1&n=20&ejercicio=tarjeta&vistas=si");
    await enter(page);
    await page.getByRole("button", { name: /^Gramática/ }).click();
    check("Gramática no pide fuente", (await sheet.locator(".pal-tabs").count()) === 0);
    await shot(page, "gramatica-hoja");
    await start(/^Empezar · 20 frases/, "?ejercicio=gramatica&n=20");
    await enter(page);
    await page.locator(".pra-words button").nth(1).click();
    await sheet.getByRole("heading", { name: "Elige cómo practicarlo" }).waitFor();
    check("por palabras: abre en Temas", await sheet.getByRole("radio", { name: "Temas" }).isChecked());
    await shot(page, "por-palabras");
    check("por palabras: nada se corta", !(await flaws(page)).length, await flaws(page));
    await sheet.getByPlaceholder("Buscar un tema").fill("famil");
    await sheet.locator(".pal-op").first().click();
    await sheet.getByRole("button", { name: /^Tonos/ }).click();
    const picked = await sheet.locator("input[name=fuente]:checked").inputValue();
    await sheet.getByText("Elegir por tiempo").click();
    await sheet.getByText("5", { exact: true }).click();
    const n = (await sheet.locator(".pal-foot button").first().innerText()).match(/\d+/)[0];
    await start(/^Empezar/, `?fuente=${picked}&n=${n}&ejercicio=tonos`);
    await enter(page, "es", "?ejercicio=pinyin");
    check("con ?ejercicio= la hoja llega abierta", await sheet.getByRole("heading", { name: "Pinyin" }).isVisible());
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    await page.context().close();
  };
  const upToDate = async () => {
    const page = await login(fresh, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await enter(page);
    await shot(page, "al-dia");
    check("sin repasos: «Estás al día», sin rojo ni botones", (await page.locator("h1").innerText()).includes("Estás al día") && !(await page.locator(".pra-go").count()) && !(await red(page, "main")).length);
    check("sin repasos: nada se corta", !(await flaws(page)).length, await flaws(page));
    await page.setViewportSize({ width: 1280, height: 800 });
    await shot(page, "al-dia-1280");
    await page.context().close();
  };
  const jobs = [paths, upToDate, () => size(390, 844), () => size(390, 844, "dark"), () => size(360, 640), () => size(320, 640), () => size(768, 1024), () => size(1024, 768), () => size(1280, 800), () => size(1280, 800, "dark"), () => size(390, 844, "light", "en"), () => size(390, 844, "light", "zh")];
  // La primera vez compila: se calienta con una visita; luego, de tres en tres.
  await (async () => { const p = await login(fresh, {}); await enter(p); await p.context().close(); })();
  await Promise.all([0, 1, 2].map(async () => { for (let job; (job = jobs.shift());) await job().catch((e) => check("recorrido", false, e.message.slice(0, 400))); }));
} finally {
  await browser.close();
  for (const s of [full, fresh]) await db.auth.admin.deleteUser(s.id);
}
console.log(failures.length ? `${failures.length} con problemas` : "Todo bien");
process.exit(failures.length ? 1 : 0);
