// «Completar» tapa la palabra donde va suelta y no a media palabra (家 en 我家, no en 大家), contra la base de DESARROLLO.
// Alumno temporal que se borra. 20 palabras de HSK 1 y una captura por tema, siempre de la misma palabra.
// Uso, desde el checkout principal: node --env-file=.env.dev.local --experimental-strip-types <carpeta>/tests/scripts/hueco-palabra.mjs [puerto=3082] [antes|despues]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";
import { blank, standsAlone } from "../../src/lib/cloze.ts";

const [port = "3082", fase = "despues"] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local, desde el checkout principal.");
const dir = path.resolve("bitacora-capturas", new Date().toLocaleDateString("sv"));
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const { data: senses, error: se } = await db.from("senses").select("words(hanzi), sentences(zh, pinyin)").eq("catalog_source_id", "cti-hsk3-2026").lte("catalog_source_order", 300);
if (se) throw se;
const frases = new Map(senses.map((s) => [s.words.hanzi, s.sentences]));
const han = (s) => s.replace(/[^\p{Script=Han}]/gu, "");
const suelta = (f, h) => blank(f.zh, h) && han(f.zh) !== h && standsAlone(f.zh, f.pinyin, h);
const email = `hueco-${Date.now()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`http://localhost:${port}/es/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=20&ejercicio=completar`);
  const malas = [];
  let fotos = 0;
  for (let i = 0; i < 20; i++) {
    await page.locator(".com-gap:not([data-done])").first().waitFor();
    const antesDeResponder = [];
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme });
      antesDeResponder.push([theme, await page.screenshot({ style: "nextjs-portal { display: none }" })]);
    }
    await page.locator(".cua-opt").first().click();
    const h = await page.locator(".cua-opt[data-state=right] .cua-hanzi").textContent();
    const visto = han(await page.locator("main").innerText());
    const f = (frases.get(h) ?? []).toSorted((a, b) => b.zh.length - a.zh.length).find((x) => visto.includes(han(x.zh)));
    console.log(`   ${h} · ${f?.zh}`);
    if (f && !suelta(f, h) && frases.get(h).some((x) => suelta(x, h))) malas.push(`${h} ${f.zh}`);
    if (h === "中国" && ++fotos) for (const [theme, png] of antesDeResponder) writeFileSync(path.join(dir, `hueco-palabra-390${theme === "dark" ? "-oscuro" : ""}-${fase}.png`), png);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  if (fase === "antes") console.log("a media palabra:", malas);
  else check("ningún hueco a media palabra si había otra frase", !malas.length, malas);
  if (!fotos) console.log("sin 中国 en la tanda: no hay captura");
  // La app guarda en cola: se espera antes de borrar al alumno.
  await page.waitForTimeout(3000);
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(created.user.id);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
