// «Repasar»: se decide en el frente y se comprueba. Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Mira lo que se guarda en student_events. Capturas a 360, 390 y 1280 px, claro y oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/repasar-frente.mjs [puerto=3082] [antes]
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3082", phase = "despues"] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local, desde el checkout principal.");
const dir = path.resolve("bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
/** 为, 跟, 被, 向, 才, 应该 y 关于, por número del temario. */
const ORDER = [875, 345, 519, 894, 544, 939, 656];
const { data: rows, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", ORDER);
if (se) throw se;
const ids = ORDER.map((n) => rows.find((r) => r.catalog_source_order === n).id);
const email = `frente-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const events = async () => {
  const { data, error: ee } = await db.from("student_events").select("sense_id, outcome, rating, used_help").eq("student_id", student).order("at");
  if (ee) throw ee;
  return data;
};
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const rate = (name) => page.getByRole("group", { name: /Qué tal|Era eso/ }).getByRole("button", { name, exact: true });
  const shots = async (name, sizes = [[360, 640], [390, 844], [1280, 900]]) => {
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const theme of ["dark", "light"]) {
        await page.emulateMedia({ colorScheme: theme });
        await page.waitForTimeout(600); // el cambio de tema es gradual
        check(`${name}: nada se sale a ${width} px`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: path.join(dir, `repasar-${name}-${width}${theme === "dark" ? "-oscuro" : ""}-${phase}.png`) });
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  await page.goto(`${base}/estudiante?repaso=estas&palabras=${ids.join(",")}&ejercicio=tarjeta`);
  const show = page.getByRole("button", { name: "Mostrar respuesta" }).locator("visible=true");
  await show.waitFor();
  await page.waitForTimeout(2500); // que termine el trazo
  await shots("1-frente");
  if (phase === "antes") {
    await show.click();
    await shots("2-respuesta");
  } else {
    const place = async () => Math.round((await rate("Bien").boundingBox()).y);
    const at = await place();
    const step = () => page.getByRole("progressbar").getAttribute("aria-valuenow");
    // 1.ª: «Bien» en el frente enseña la respuesta y no guarda hasta «Siguiente»; se puede cambiar.
    await rate("Bien").click();
    await btn("Siguiente").waitFor();
    check("«Bien» enseña la respuesta sin pasar", (await rate("Bien").getAttribute("aria-pressed")) === "true" && (await step()) === "0");
    check("las valoraciones no se mueven", (await place()) === at, [at, await place()]);
    await shots("2-respuesta");
    await btn("Ver la ficha completa").click();
    await page.getByTestId("card-examples").waitFor();
    await shots("3-ficha");
    await btn("Volver a la palabra").click();
    check("aún no se guardó nada", (await events()).length === 0);
    await rate("Me costó").click();
    await btn("Siguiente").click();
    // 2.ª: ver la respuesta sin decidir y valorar pasa sola, como antes.
    await show.waitFor();
    check("la siguiente empieza sin elección", (await page.locator("[aria-pressed=true]").count()) === 0 && (await step()) === "1");
    await show.click();
    await shots("4-sin-decidir", [[390, 844]]);
    await rate("Fácil").click();
    // 3.ª: con el teclado.
    await show.waitFor();
    await page.keyboard.press("3");
    await btn("Siguiente").waitFor();
    await page.keyboard.press("Space");
    // 4.ª: «Ya la sé», ahora junto a la respuesta.
    await show.waitFor();
    check("«Ya la sé» no está en el frente", (await btn("Ya la sé").count()) === 0);
    await rate("Fácil").click();
    await btn("Ya la sé").click();
    // 5.ª: «No la sé» no ofrece «Ya la sé»; el pinyin en el frente cuenta como ayuda.
    await show.waitFor();
    await btn("Mostrar pinyin").click();
    await rate("No la sé").click();
    check("con «No la sé» no se ofrece «Ya la sé»", (await btn("Ya la sé").count()) === 0);
    await page.keyboard.press("Space");
    await show.waitFor();
    const t = Date.now();
    let saved = [];
    while ((saved = await events()).length < 5 && Date.now() - t < 15_000) await page.waitForTimeout(500);
    const got = ids.slice(0, 5).map((id) => { const e = saved.find((x) => x.sense_id === id); return e && `${e.outcome}/${e.rating}`; });
    check("se guarda la última elección de cada una, una vez", saved.length === 5 && got.join() === "wrong/2,correct/4,correct/3,known/null,wrong/1", { n: saved.length, got });
    check("mostrar el pinyin cuenta como ayuda", saved.find((e) => e.sense_id === ids[4])?.used_help === true, saved);
    // Una palabra de dos caracteres.
    await btn("Ocultar pinyin").click();
    await shots("5-dos-caracteres", [[360, 640]]);
    // El final (D25): sin nota, agrupado por lo que dijo de cada palabra.
    for (let i = 5; i < ids.length; i++) { await show.waitFor(); await rate("Bien").click(); await btn("Siguiente").click(); }
    await page.locator(".fin").waitFor();
    const groups = (await page.locator(".fin-sheet h2").allInnerTexts()).join(" | ");
    check("el final agrupa por valoración", groups === "↶No la sé · 1 | ~Me costó · 1 | ✓Bien · 3 | ✓✓Fácil · 1 | Ya la sé · 1", groups);
    check("el final no pone nota", (await page.locator(".fin-score").innerText()) === "Repasaste 7 palabras" && (await page.getByText("Según tú, recordaste 5 sin esfuerzo.").count()) === 1 && (await page.getByText("Vuelven en unos 10 minutos.").count()) === 1);
    check("lo principal es seguir repasando", /Seguir repasando|palabras más/.test(await page.locator(".fin-bar > *").first().innerText()), await page.locator(".fin-bar").innerText());
    await shots("6-final");
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  check("el alumno temporal se borró", !(await db.auth.admin.deleteUser(student)).error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
