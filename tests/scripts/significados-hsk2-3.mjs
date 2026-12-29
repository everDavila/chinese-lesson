// Los significados de HSK 2 y 3 sin sentidos sueltos se ven en la ficha y en «Elegir», contra la base de DESARROLLO.
// Alumno temporal que se borra. Fichas de muestra a 390 px y una tanda de «Elegir» a 360 y 390, claro y oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/significados-hsk2-3.mjs [puerto=3082] [antes|despues]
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
const C = JSON.parse(readFileSync(new URL("../../contenido/borradores/correcciones-hsk2-3-b.json", import.meta.url), "utf8")).significados;
const MUESTRA = [445, 459, 623, 824, 978]; // 头, 下面, 房子, 上衣 (el más largo), 只是
const campo = fase === "antes" ? "antes" : "despues";
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", MUESTRA);
if (se) throw se;
const email = `significados-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
const plano = (s) => s.replace(/[\s·;]/g, "");
try {
  const run = async (colorScheme) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme })).newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => check("sin errores de página", false, e.message));
    await page.goto(`http://localhost:${port}/es/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    const foto = async (n) => {
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.screenshot({ path: path.join(dir, `significados-hsk2-3-${n}-390${colorScheme === "dark" ? "-oscuro" : ""}-${fase}.png`) });
    };
    for (const s of senses) {
      const m = C.find((x) => x.orden === s.catalog_source_order);
      await page.goto(`http://localhost:${port}/es/estudiante/palabra/${s.id}`);
      await page.waitForLoadState("networkidle");
      const texto = plano(await page.locator("main").innerText());
      check(`${colorScheme} ficha ${m.hanzi}`, texto.includes(plano(m[campo])), texto.slice(0, 200));
      if (m.orden === 459) await foto("xiamian");
    }
    await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-3&n=20&ejercicio=elegir`);
    await page.locator(".cua-opt").first().waitFor();
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      const r = await page.evaluate(() => ({ ancho: document.documentElement.scrollWidth - innerWidth, n: document.querySelectorAll(".cua-opt").length,
        cortes: [...document.querySelectorAll(".cua-opt .cua-main, .cua-opt .cua-rest")].filter((e) => e.scrollHeight > e.clientHeight + 3 && getComputedStyle(e).display !== "inline").map((e) => e.textContent) }));
      check(`${colorScheme} «Elegir» a ${width}`, r.n === 4 && r.ancho <= 0 && !r.cortes.length, r);
    }
    await foto("elegir");
  };
  await Promise.all([run("light"), run("dark")]);
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(created.user.id);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
