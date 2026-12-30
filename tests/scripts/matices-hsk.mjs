// Los matices corregidos de HSK 1-3 se ven enteros en su ficha, contra la base de DESARROLLO. Alumno temporal que se borra.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/matices-hsk.mjs [puerto=3082] [antes|despues]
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
const lote = JSON.parse(readFileSync(new URL("../../contenido/borradores/correcciones-matices.json", import.meta.url), "utf8")).matices.filter((m) => m.antes.es !== m.despues.es);
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", lote.map((m) => m.orden));
if (se) throw se;
const email = `matices-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
const plano = (s) => s.replace(/\s/g, "");
try {
  await Promise.all(["light", "dark"].map(async (colorScheme) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme })).newPage();
    page.setDefaultTimeout(60_000);
    page.on("pageerror", (e) => check("sin errores de página", false, e.message));
    await page.goto(`http://localhost:${port}/es/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    for (const m of lote) {
      const id = senses.find((s) => s.catalog_source_order === m.orden).id;
      await page.goto(`http://localhost:${port}/es/estudiante/palabra/${id}`);
      await page.waitForLoadState("networkidle");
      const boton = page.locator("main").locator("button, summary", { hasText: /^Matiz$/ }).first();
      await boton.click();
      await boton.evaluate((e) => e.scrollIntoView({ block: "center" }));
      const texto = plano(await page.locator("main").innerText());
      const ancho = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(`${colorScheme} ficha ${m.hanzi}`, texto.includes(plano(m[fase].es)) && ancho <= 0, { ancho, texto: texto.slice(0, 400) });
      if (m.orden === 33) {
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
        await page.screenshot({ path: path.join(dir, `matices-dian-390${colorScheme === "dark" ? "-oscuro" : ""}-${fase}.png`) });
      }
    }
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
