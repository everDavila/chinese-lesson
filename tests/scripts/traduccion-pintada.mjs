// En la ficha, la traducción lleva pintado lo que equivale a la palabra. Contra la base de DESARROLLO.
// Alumno temporal que se borra. Capturas de 为 a 390 y 1280 px, claro y oscuro.
// Uso, desde el checkout principal: node --env-file=.env.dev.local <carpeta>/tests/scripts/traduccion-pintada.mjs [puerto=3082] [antes|despues]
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
/** Por número del temario: lo que debe salir pintado, en orden (español e inglés de cada frase). */
const casos = [{ orden: 875, hanzi: "为", pintado: ["por", "for", "para", "for"], captura: "wei" }];
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("id, catalog_source_order").eq("catalog_source_id", "cti-hsk3-2026").in("catalog_source_order", casos.map((x) => x.orden));
if (se) throw se;
const email = `pintada-${Date.now()}@example.com`, password = crypto.randomUUID();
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
  for (const c of casos) for (const ancho of [390, 1280]) {
    await page.setViewportSize({ width: ancho, height: ancho === 390 ? 844 : 900 });
    await page.goto(`http://localhost:${port}/es/estudiante/palabra/${senses.find((s) => s.catalog_source_order === c.orden).id}`);
    await page.waitForLoadState("networkidle");
    const mas = page.locator("summary", { hasText: "Ver más ejemplos" }).first();
    if (await mas.count()) await mas.click();
    const ver = page.getByRole("button", { name: "Mostrar traducción" });
    while (await ver.count()) await ver.first().click();
    const pintado = await page.locator("main li strong").allInnerTexts();
    const quiere = fase === "antes" ? [] : c.pintado;
    check(`${c.hanzi} a ${ancho} px`, quiere.every((t, i) => pintado[i] === t) && (fase !== "antes" || !pintado.length), pintado);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    for (const tema of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme: tema });
      await page.waitForTimeout(600); // el cambio de tema es gradual
      await page.locator("main li").first().evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.screenshot({ path: path.join(dir, `pintada-${c.captura}-${ancho}${tema === "dark" ? "-oscuro" : ""}-${fase}.png`) });
    }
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
