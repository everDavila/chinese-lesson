// La ficha muestra la clase de palabra corregida (correcciones-clase.json), contra la base de DESARROLLO.
// Alumno temporal que se borra. 390 px, claro; captura de 张 también en oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/clase-de-palabra.mjs [puerto=3082]
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3082"] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local, desde el checkout principal.");
const dir = path.resolve("bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const { categorias, significados } = JSON.parse(readFileSync(new URL("../../contenido/borradores/correcciones-clase.json", import.meta.url), "utf8"));
const ES = { noun: "sustantivo", verb: "verbo", "measure word": "clasificador", adjective: "adjetivo", adverb: "adverbio", preposition: "preposición", conjunction: "conjunción" };
const casos = [...categorias.map((x) => ({ ...x, texto: ES[x.despues] })), ...significados.map((x) => ({ ...x, texto: x.despues.split(";")[0] }))];
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", casos.map((x) => x.orden));
if (se) throw se;
const email = `clase-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(60_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`http://localhost:${port}/es/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  for (const c of casos) {
    await page.goto(`http://localhost:${port}/es/estudiante/palabra/${senses.find((s) => s.catalog_source_order === c.orden).id}`);
    await page.waitForLoadState("networkidle");
    const texto = await page.locator("main").first().innerText();
    check(`${c.hanzi}: ${c.texto}`, texto.toLowerCase().includes(c.texto), texto.slice(0, 160));
    if (c.hanzi !== "张") continue;
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: path.join(dir, "clase-zhang-390-despues.png") });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.screenshot({ path: path.join(dir, "clase-zhang-390-oscuro-despues.png") });
    await page.emulateMedia({ colorScheme: "light" });
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(created.user.id);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
