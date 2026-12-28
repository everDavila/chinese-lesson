// Las correcciones de HSK 2 y 3 se ven en la ficha de cada palabra, contra la base de DESARROLLO.
// Alumno temporal que se borra. Muestra fija de fichas, 390 px, claro y oscuro (capturas de 卡 y 包).
// Uso: node --env-file=.env.dev.local tests/scripts/correcciones-hsk2-3.mjs [puerto=3067]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const port = process.argv[2] ?? "3067";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const C = JSON.parse(readFileSync("contenido/borradores/correcciones-hsk2-3.json", "utf8"));
const MUESTRA = [725, 307, 769, 970, 822, 361]; // 卡, 包, 米, 照, y dos traducciones/frases más
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", MUESTRA);
if (se) throw se;
const email = `correcciones-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const run = async (colorScheme) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme })).newPage();
    page.setDefaultTimeout(40_000);
    page.on("pageerror", (e) => check("sin errores de página", false, e.message));
    await page.goto(`http://localhost:${port}/es/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    for (const s of senses) {
      const orden = s.catalog_source_order;
      const frases = C.frases.filter((x) => x.orden === orden), m = C.significados.find((x) => x.orden === orden);
      const hanzi = (m ?? frases[0])?.hanzi;
      if (!hanzi) continue;
      await page.goto(`http://localhost:${port}/es/estudiante/palabra/${s.id}`);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      const mas = page.getByText(/Ver más ejemplos/);
      if (await mas.count()) await mas.first().click();
      await page.waitForTimeout(300);
      const texto = (await page.locator("main").innerText()).replace(/\s/g, "");
      if (m) check(`${colorScheme} ${hanzi}: significado`, texto.includes(m.despues.replace(/\s/g, "")), texto.slice(0, 200));
      for (const f of frases) {
        if (f.despues) check(`${colorScheme} ${hanzi}: ${f.despues.zh}`, texto.includes(f.despues.zh), texto.slice(0, 400));
        check(`${colorScheme} ${hanzi}: ya no está ${f.antes}`, !texto.includes(f.antes));
      }
      if (orden === 725 || orden === 307) {
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
        await page.screenshot({ fullPage: true, path: path.join(dir, `correcciones-hsk-${orden === 725 ? "ka" : "bao"}-390${colorScheme === "dark" ? "-oscuro" : ""}-despues.png`) });
      }
    }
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
