// Los significados en inglés de HSK 1 se ven en la lista de Aprende con la app en inglés, contra la base de DESARROLLO.
// (La ficha y los ejercicios enseñan siempre el español.) Alumno temporal que se borra. 360 y 390 px, claro y oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/ingles-hsk1.mjs [puerto=3082] [antes|despues]
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3082", fase = "despues"] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local, desde el checkout principal.");
const dir = path.resolve("bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const lote = JSON.parse(readFileSync(new URL("../../contenido/borradores/correcciones-ingles-hsk1.json", import.meta.url), "utf8")).ingles;
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const email = `ingles-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
const plano = (s) => s.replace(/\s/g, "");
try {
  await Promise.all(["light", "dark"].map(async (colorScheme) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme })).newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => check("sin errores de página", false, e.message));
    await page.goto(`http://localhost:${port}/en/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    await page.goto(`http://localhost:${port}/en/aprende/hsk/1?vista=lista`);
    await page.waitForLoadState("networkidle");
    const filas = (await page.locator("main li").allTextContents()).map(plano);
    const faltan = lote.filter((m) => m[fase] && !filas.some((f) => f.includes(m.hanzi) && f.includes(plano(m[fase])))).map((m) => `${m.id} ${m.hanzi}`);
    check(`${colorScheme} las ${lote.length} palabras en la lista`, !faltan.length, { filas: filas.length, faltan: faltan.slice(0, 10) });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`${colorScheme} sin desborde a ${width}`, sobra <= 0, sobra);
    }
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.locator("main li").filter({ hasText: "男" }).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: path.join(dir, `ingles-hsk1-lista-390${colorScheme === "dark" ? "-oscuro" : ""}-${fase}.png`) });
  }));
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(created.user.id);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
