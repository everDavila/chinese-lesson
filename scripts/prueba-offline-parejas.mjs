// Prueba: jugar Parejas con la red cortada y comprobar que lo jugado llega a la base al volver.
// Contra la base de DESARROLLO (usa la sesión guardada: npm run test:sesion:dev alumno).
// Uso: node scripts/prueba-offline-parejas.mjs [puerto]   (3060 = esta rama; 3001 = el estado anterior)
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const port = process.argv[2] ?? "3060";
const env = Object.fromEntries(readFileSync(".env.dev.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]));
const state = JSON.parse(readFileSync("tests/.auth-dev/alumno.json", "utf8"));

// id del alumno: sale de la cookie de sesión de Supabase (troceada en .0, .1…).
const parts = state.cookies.filter((c) => /auth-token/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name));
const raw = parts.map((c) => c.value).join("").replace(/^base64-/, "");
let studentId;
try { studentId = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")).user.id; } catch { studentId = JSON.parse(decodeURIComponent(parts.map((c) => c.value).join(""))).user.id; }

const count = async (table, extra = "") => {
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${table}?select=id&student_id=eq.${studentId}${extra}`, { method: "HEAD", headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, Prefer: "count=exact" } });
  return Number(r.headers.get("content-range")?.split("/")[1]);
};
const db = async () => ({ eventos: await count("student_events"), sesiones: await count("student_sessions") });

const browser = await chromium.launch();
const ctx = await browser.newContext({ storageState: "tests/.auth-dev/alumno.json", viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await ctx.newPage();
const out = { puerto: port };
const pending = () => page.evaluate(() => new Promise((res) => {
  const open = indexedDB.open("renshi");
  open.onerror = () => res(null);
  open.onupgradeneeded = () => { open.transaction.abort(); res(null); };
  open.onsuccess = () => { const db = open.result; if (!db.objectStoreNames.contains("outbox")) return res(null); const g = db.transaction("outbox").objectStore("outbox").getAll(); g.onsuccess = () => res(g.result.length); g.onerror = () => res(null); };
}));

await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=5&ejercicio=emparejar`, { waitUntil: "networkidle" });
await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
const tiles = () => page.locator("main .grid.grid-cols-2 button");
await tiles().first().waitFor({ timeout: 30000 });
out.antes = await db();

await ctx.setOffline(true);
out.navigatorOnLine = await page.evaluate(() => navigator.onLine);

// Un fallo a propósito (genera un evento) y luego se completa todo a fuerza bruta.
const total = await tiles().count(), n = total / 2;
const matched = () => page.locator("main .grid button[class*='rating-3']").count();
const libres = () => tiles().evaluateAll((els) => els.map((e) => !e.disabled));
for (let intento = 0; intento < n && !out.falloHecho; intento++) {
  const lib = await libres();
  const i = lib.slice(0, n).findIndex(Boolean), j = n + lib.slice(n).findIndex(Boolean);
  if (i < 0 || j < n) break;
  const antes = await matched();
  await tiles().nth(i).click(); await tiles().nth(j).click(); await page.waitForTimeout(100);
  if ((await matched()) === antes) out.falloHecho = true; // no coincidían: es el fallo
}
for (let guard = 0; guard < 300; guard++) {
  if (await page.getByText("¡Listo!").count()) break;
  const accion = page.getByRole("button", { name: /^(Terminar|Repasar los fallos|Siguiente ronda)$/ });
  if ((await accion.count()) && (await accion.first().isEnabled())) { await accion.first().click(); await page.waitForTimeout(200); continue; }
  const estado = await tiles().evaluateAll((els) => els.map((e) => !e.disabled && !e.className.includes("rating-3")));
  const t = estado.length / 2, izq = estado.slice(0, t).findIndex(Boolean);
  if (izq < 0) { await page.waitForTimeout(200); continue; }
  for (let j = t; j < estado.length; j++) {
    if (!estado[j]) continue;
    const sel = await tiles().nth(izq).evaluate((e) => e.className.includes("border-foreground"));
    if (!sel) await tiles().nth(izq).click();
    await tiles().nth(j).click(); await page.waitForTimeout(120);
    if ((await tiles().count()) === 0 || (await tiles().nth(izq).isDisabled({ timeout: 500 }).catch(() => true))) break;
  }
}
out.terminoSinRed = (await page.getByText("¡Listo!").count()) > 0;
await page.waitForTimeout(800);
out.sinRed = { enCola: await pending(), base: await db() };

await ctx.setOffline(false);
for (let i = 0; i < 20; i++) { await page.waitForTimeout(500); if ((await pending()) === 0) break; }
await page.waitForTimeout(1000);
out.conRed = { enCola: await pending(), base: await db() };
console.log(JSON.stringify(out, null, 1));
await browser.close();
