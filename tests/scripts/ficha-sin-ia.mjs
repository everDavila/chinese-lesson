// La ficha y el reverso de las tarjetas, sin IA: ni «Explicar» ni «¿Tienes una duda…?». El matiz escrito a mano sigue.
// Crea un alumno temporal en hanzi-dev y lo borra al final.
// Uso: node --env-file=.env.dev.local tests/scripts/ficha-sin-ia.mjs [base] [prefijo de capturas]
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [, , base = "http://localhost:3082/es", out] = process.argv;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url?.includes("//pkro")) throw new Error("Solo contra hanzi-dev.");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const pick = async (written) => {
  const q = db.from("senses").select("id, nuance_es, words!inner(hanzi)").eq("catalog_source_id", "cti-hsk3-2026").lte("catalog_source_order", 300);
  const { data, error } = await (written ? q.not("nuance_es", "is", null) : q.is("nuance_es", null)).order("catalog_source_order").limit(1).single();
  if (error) throw error;
  return data;
};
const words = { "con-matiz": await pick(true), "sin-matiz": await pick(false) };
const email = `sin-ia-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
let failures = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : ` ${extra}`}`); failures += Number(!ok); };
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(20000);
  const tap = (name) => page.getByRole("button", { name, exact: true }).click();
  const shots = async (name) => {
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme });
      await page.waitForTimeout(400);
      if (out) await page.screenshot({ path: `${out}-${name}-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" });
    }
  };
  const noAi = async (name, root) => {
    const text = await root.innerText();
    check(`${name}: sin IA`, !/Explicar|Tienes una duda|\bIA\b/.test(text), text.match(/Explicar.*|.*duda.*/g)?.join(" / "));
    check(`${name}: nada se sale`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  };
  await page.goto(`${base}/login`);
  await page.waitForLoadState("networkidle");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  for (const [name, s] of Object.entries(words)) {
    console.log(`· ${name}: ${s.words.hanzi}`);
    await page.goto(`${base}/estudiante?repaso=estas&palabras=${s.id}&ejercicio=escribir`);
    await page.locator(".esc-box [role=application] svg").first().waitFor();
    for (const b of ["No me sale", "Seguir", "Terminar"]) await tap(b);
    await page.locator("button.fin-row").first().click();
    const sheet = page.locator(".fic");
    await sheet.waitFor();
    await shots(`ficha-${name}`);
    await noAi(`ficha ${name}`, sheet);
    const nuance = sheet.locator("summary", { hasText: /^Matiz$/ });
    check(`ficha ${name}: Matiz ${s.nuance_es ? "está y se abre" : "no está"}`, (await nuance.count()) === (s.nuance_es ? 1 : 0));
    if (s.nuance_es && (await nuance.count())) {
      await nuance.click();
      check("el matiz es el escrito", (await sheet.innerText()).includes(s.nuance_es.slice(0, 15)));
    }
    await page.goto(`${base}/estudiante?repaso=estas&palabras=${s.id}&ejercicio=tarjeta`);
    await tap("Mostrar respuesta");
    await page.getByRole("button", { name: /ficha/i }).first().click();
    await page.waitForTimeout(600);
    await shots(`tarjeta-${name}`);
    await noAi(`tarjeta ${name}`, page.locator("main"));
  }
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 4).join(" "));
} finally {
  await browser.close();
  const { error: e } = await db.auth.admin.deleteUser(created.user.id);
  console.log(e ? `NO se borró el alumno: ${e.message}` : "Alumno temporal borrado.");
}
process.exit(failures ? 1 : 0);
