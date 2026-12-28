// Mide la vuelta al inicio después de una práctica larga, contra la base de DESARROLLO.
// Crea un alumno temporal, abre un ejercicio desde el inicio, falla una pregunta de verdad, adelanta
// el reloj del navegador (Date.now) los minutos indicados y vuelve al inicio: así se ve cuándo vence
// la memoria del navegador (HOME_MEMORY en src/lib/home-memory.ts) sin esperar de verdad.
// Al final borra al alumno. Necesita un build de producción hecho con las variables de .env.dev.local.
// Uso: node --env-file=.env.dev.local scripts/medir-vuelta-larga.mjs <base> [minutos: 2,8,59,61; "" = solo el cierre de sesión]
import { createClient } from "@supabase/supabase-js";
import { chromium } from "@playwright/test";
const [base = "http://localhost:3090", lista = "2,8,59,61"] = process.argv.slice(2);
const REPETICIONES = 3;
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = `vuelta-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    const real = Date.now.bind(Date);
    window.__salto = 0;
    Date.now = () => real() + window.__salto;
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  await page.goto(`${base}/es/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  const eventos = async () => (await db.from("student_events").select("*", { count: "exact", head: true }).eq("student_id", student)).count;
  // Falla la pregunta que esté en pantalla («Elegir») y espera a que el envío llegue a la base.
  const fallar = async () => {
    const antes = await eventos();
    const siguiente = page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ });
    for (let i = 0; i < 10 && (await eventos()) === antes; i++) {
      if (await siguiente.count()) await siguiente.click();
      await page.locator("main li button[aria-pressed]").nth(i % 3).click();
      await siguiente.waitFor();
      await page.waitForTimeout(500);
    }
    if ((await eventos()) === antes) throw new Error("La práctica no llegó a la base");
  };
  // La primera práctica saca al alumno del inicio de «alumno nuevo».
  await page.goto(`${base}/es/estudiante?fuente=hsk-1&n=10&ejercicio=elegir`);
  await fallar();

  const volver = page.locator('a[href="/es"]:visible').first();
  for (const min of lista.split(",").filter(Boolean).map(Number)) {
    const r = [];
    for (let i = 0; i < REPETICIONES; i++) {
      await page.goto(`${base}/es`, { waitUntil: "load" });
      await page.locator("#today-title").waitFor();
      await page.waitForTimeout(500);
      // Navegación de cliente al ejercicio, como en la app (una recarga borraría la memoria).
      await page.evaluate(() => window.next.router.push("/es/estudiante?fuente=hsk-1&n=10&ejercicio=elegir"));
      await page.waitForURL(/ejercicio=elegir/);
      await page.locator("main li button[aria-pressed]").first().waitFor();
      await fallar();
      const pedidos = [];
      const anotar = (q) => q.method() === "GET" && new URL(q.url()).pathname === "/es" && pedidos.push(1);
      await page.evaluate((ms) => { window.__salto = ms; }, min * 60_000);
      page.on("request", anotar);
      const t0 = performance.now();
      await volver.click();
      await page.locator("#today-title").waitFor();
      const visible = performance.now() - t0;
      const recalc = await page.locator("[data-recalc]").getAttribute("data-recalc");
      await page.locator('[data-recalc="false"]').waitFor();
      r.push([Math.round(visible), Math.round(performance.now() - t0), recalc, pedidos.length]);
      page.off("request", anotar);
    }
    const col = (k) => r.map((x) => x[k]).join(" / ");
    console.log(`${min} min: visible ${col(0)} ms · al día ${col(1)} ms · calculando ${col(2)} · pedidos ${col(3)}`);
  }
  // Cerrar sesión con el inicio en memoria: no debe seguir saliendo el del alumno.
  await page.goto(`${base}/es`, { waitUntil: "load" });
  await page.locator("#today-title").waitFor();
  await page.evaluate(() => window.next.router.push("/es/estudiante/perfil"));
  await page.locator("main form button", { hasText: "Salir" }).click();
  await page.waitForURL((u) => u.pathname === "/es");
  await page.locator('a[href*="login"]').first().waitFor();
  const queda = await page.locator("#today-title").count();
  console.log(`${queda ? "✗" : "✓"} al cerrar sesión no queda el inicio del alumno`);
  if (queda) process.exitCode = 1;
} finally {
  await browser.close();
  const { error: e } = await db.auth.admin.deleteUser(student);
  console.log(e ? `OJO: no se borró ${student}: ${e.message}` : "Alumno temporal borrado.");
}
