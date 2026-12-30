// La ficha completa de «Repasar» con 爸爸, 什么 y 爱 a cuatro tamaños: qué se sale a lo ancho y capturas. Base de DESARROLLO, alumno temporal que se borra.
// Uso: node --env-file=.env.dev.local tests/scripts/repasar-ficha.mjs [puerto=3096] <carpeta de capturas>
import { mkdirSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3096", out = "."] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: levels, error: le } = await db.from("word_levels").select("sense_id, words!inner(hanzi)").eq("standard", "hsk-3.0").eq("level", 1).in("words.hanzi", ["爸爸", "什么", "爱"]);
if (le) throw le;
const email = `ficha-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID();
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
let bad = 0;
try {
  await Promise.all([[390, 844, "dark"], [390, 844, "light"], [1280, 800, "light"], [1787, 1196, "dark"]].map(async ([width, height, colorScheme]) => {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion: "reduce" })).newPage();
    page.setDefaultTimeout(40_000);
    page.on("pageerror", (e) => { bad++; console.log("✗", e.message); });
    await page.goto(`${base}/login`);
    await page.locator("input[type=email]").fill(email);
    await page.locator("input[type=password]").fill(password);
    await page.locator("input[type=password]").press("Enter");
    await page.waitForURL((u) => !u.pathname.endsWith("/login"));
    for (const hanzi of ["爸爸", "什么", "爱"]) {
      const id = levels.find((l) => l.words.hanzi === hanzi).sense_id;
      await page.goto(`${base}/estudiante?repaso=estas&palabras=${id}&ejercicio=tarjeta`);
      await page.waitForFunction(() => [...document.querySelectorAll("main button")].some((b) => Object.keys(b).some((k) => k.startsWith("__reactProps"))));
      await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
      await page.getByRole("button", { name: "Mostrar respuesta" }).locator("visible=true").click();
      await page.getByRole("button", { name: "Ver la ficha completa" }).click();
      await page.getByRole("button", { name: "Volver a la palabra" }).waitFor();
      await page.waitForTimeout(500);
      const wide = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll("main *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && (e === document.documentElement || /auto|scroll/.test(getComputedStyle(e).overflowX))).map((e) => {
        const right = e.getBoundingClientRect().right;
        return `${e.tagName} ${e.scrollWidth}>${e.clientWidth}: ${[...e.querySelectorAll("*")].filter((c) => c.getBoundingClientRect().right > right).slice(0, 3).map((c) => `${c.tagName}.${c.getAttribute("class")?.slice(0, 90)}`).join(" | ")}`;
      }));
      if (wide.length) { bad++; console.log(`✗ ${hanzi} ${width}: barra a lo ancho`, wide); } else console.log(`✓ ${hanzi} ${width}`);
      await page.screenshot({ path: `${out}/${hanzi}-${width}-${colorScheme}.png` });
    }
  }));
} finally {
  await browser.close();
  await db.auth.admin.deleteUser(data.user.id);
}
process.exit(bad ? 1 : 0);
