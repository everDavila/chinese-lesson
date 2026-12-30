// El Laboratorio, a un toque para el alumno: en el menú lateral (escritorio) y en Perfil (celular y tableta).
// Contra la base de DESARROLLO, con un alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/enlace-lab.mjs [puerto=3075] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3075"}/es`;
const shots = process.argv[3];
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const email = `lab-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const first = await browser.newContext();
  const login = await first.newPage();
  await login.goto(`${base}/login`);
  await login.locator("input[type=email]").fill(email);
  await login.locator("input[type=password]").fill(password);
  await login.locator("input[type=password]").press("Enter");
  await login.waitForURL((u) => !u.pathname.endsWith("/login"));
  const storageState = await first.storageState();
  for (const [width, height] of [[360, 640], [390, 844], [1024, 768], [1280, 800]]) for (const theme of ["light", "dark"]) {
    const page = await (await browser.newContext({ storageState, viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce" })).newPage();
    page.setDefaultTimeout(15_000);
    const at = `${width} ${theme === "dark" ? "oscuro" : "claro"}`;
    await page.goto(`${base}/estudiante/perfil`);
    await page.getByRole("heading", { name: "Mi cuenta" }).waitFor();
    const wide = width >= 1024;
    const link = (wide ? page.locator("aside nav") : page.locator("main")).getByRole("link", { name: "Laboratorio" });
    const there = await link.waitFor({ timeout: 4000 }).then(() => true, () => false);
    if (!wide) await (there ? link : page.getByRole("heading", { name: "Mi cuenta" })).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(400);
    if (shots) await page.screenshot({ path: `${shots}-${width}${theme === "dark" ? "-oscuro" : ""}.png` });
    check(`${at}: el enlace está`, there);
    if (there) {
      check(`${at}: hay uno solo a la vista, sin contar el pie`, (await page.locator("aside nav, main").getByRole("link", { name: "Laboratorio" }).filter({ visible: true }).count()) === 1);
      check(`${at}: nada se sale de la pantalla`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await link.click();
      await page.waitForURL(/\/lab$/);
      check(`${at}: abre el Laboratorio`, await page.getByRole("heading", { level: 1, name: "Laboratorio" }).waitFor().then(() => true, () => false));
    }
    await page.context().close();
  }
} finally {
  await browser.close();
  const gone = await db.auth.admin.deleteUser(data.user.id);
  check("el alumno temporal se borró", !gone.error);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
