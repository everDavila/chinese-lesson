// Lista los pedidos al servidor que hace el inicio al volver, con la memoria viva y vencida.
// Contra la base de DESARROLLO: crea un alumno temporal y lo borra.
// Con RETRASO=ms simula la red y con DETALLE=1 lista cada pedido.
// Uso: node --env-file=.env.dev.local scripts/ver-pedidos-inicio.mjs <base> [minutos: 2,61,61,61]
import { createClient } from "@supabase/supabase-js";
import { chromium } from "@playwright/test";
const [base = "http://localhost:3090", lista = "2,61,61,61"] = process.argv.slice(2);
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = `pedidos-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    const real = Date.now.bind(Date);
    window.__salto = 0;
    Date.now = () => real() + window.__salto;
  });
  // RETRASO=ms simula la ida y vuelta de la red: en local cada pedido tarda ~10 ms y exagera la repetición.
  const retraso = Number(process.env.RETRASO ?? 0);
  if (retraso) await ctx.route((u) => u.searchParams.has("_rsc"), async (r) => { await new Promise((ok) => setTimeout(ok, retraso)); await r.continue().catch(() => {}); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  await page.goto(`${base}/es/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  for (const min of lista.split(",").map(Number)) {
    await page.goto(`${base}/es`, { waitUntil: "load" });
    await page.locator("[data-recalc]").waitFor({ state: "attached" });
    await page.waitForTimeout(800);
    await page.evaluate(() => window.next.router.push("/es/estudiante?fuente=hsk-1&n=10&ejercicio=elegir"));
    await page.locator("main li button[aria-pressed]").first().waitFor();
    await page.waitForTimeout(800);
    const log = [];
    let t0 = 0;
    const on = (q) => {
      const h = q.headers();
      if (!h.rsc) return;
      const u = new URL(q.url());
      const e = { t: Math.round(performance.now() - t0), path: u.pathname + u.search.replace(/_rsc=[^&]*/, "").replace(/^\?$/, ""), pre: h["next-router-prefetch"] ?? "-", seg: h["next-router-segment-prefetch"] ?? "-" };
      log.push(e);
      q.response().then((r) => { e.fin = Math.round(performance.now() - t0); e.st = r?.status(); e.stale = r?.headers()["x-nextjs-stale-time"]; e.post = r?.headers()["x-nextjs-postponed"]; }).catch(() => {});
    };
    await page.evaluate((ms) => { window.__salto = ms; }, min * 60_000);
    page.on("request", on);
    t0 = performance.now();
    await page.locator('a[href="/es"]:visible').first().click();
    await page.locator("[data-recalc]").waitFor({ state: "attached" });
    const visible = Math.round(performance.now() - t0);
    await page.waitForTimeout(2500);
    page.off("request", on);
    console.log(`\n== ${min} min · visible ${visible} ms · ${log.length} pedidos RSC, ${log.filter((e) => e.path === "/es").length} a /es (${log.filter((e) => e.path === "/es" && e.seg.endsWith("__PAGE__")).length} de la pieza repetida) · enlaces a /es: ${await page.locator('a[href="/es"]').count()}`);
    if (process.env.DETALLE) log.slice(0, 14).forEach((e) => console.log(JSON.stringify(e)));
    if (process.env.DETALLE && log.length > 14) { console.log("…"); log.slice(-3).forEach((e) => console.log(JSON.stringify(e))); }
  }
} finally {
  await browser.close();
  const { error: e } = await db.auth.admin.deleteUser(created.user.id);
  console.log(e ? `OJO: no se borró: ${e.message}` : "Alumno temporal borrado.");
}
