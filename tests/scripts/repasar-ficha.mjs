// La tarjeta de «Repasar», frente y revés, con 爸爸, 什么 y 爱 a cuatro tamaños: qué se sale a lo ancho y capturas. Base de DESARROLLO, alumno temporal que se borra.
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
  await Promise.all([[360, 640, "light"], [390, 844, "dark"], [390, 844, "light"], [1280, 800, "light"], [1787, 1196, "dark"]].map(async ([width, height, colorScheme]) => {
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
      const spot = () => page.evaluate(() => [".tar-card", ".tar-bar", ".tar-flip button"].map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return `${Math.round(r.y)}+${Math.round(r.height)}`; }).join(" "));
      await page.waitForTimeout(600);
      await page.waitForFunction(() => !document.querySelector(".tar-front")?.getAnimations({ subtree: true }).length);
      await page.screenshot({ path: `${out}/${hanzi}-${width}-${colorScheme}-frente.png` });
      const before = await spot();
      const hidden = await page.evaluate(() => !document.querySelector(".fic") && document.querySelector(".tar-front").scrollHeight <= document.querySelector(".tar-front").clientHeight + 1);
      await page.getByRole("button", { name: "Ver ficha completa" }).click();
      await page.getByRole("button", { name: "Volver al frente" }).waitFor();
      await page.waitForTimeout(300);
      if (!hidden || before !== await spot()) { bad++; console.log(`✗ ${hanzi} ${width}: el frente enseña la ficha, se corta o la tarjeta se mueve al girar`, hidden, before, await spot()); }
      const ai = (await page.locator(".tar-back").innerText()).match(/Explicar|Tienes una duda/);
      if (ai) { bad++; console.log(`✗ ${hanzi} ${width}: vuelve la IA`, ai[0]); }
      const wide = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll("main *")].filter((e) => e.scrollWidth > e.clientWidth + 1 && (e === document.documentElement || /auto|scroll/.test(getComputedStyle(e).overflowX))).map((e) => {
        const right = e.getBoundingClientRect().right;
        return `${e.tagName} ${e.scrollWidth}>${e.clientWidth}: ${[...e.querySelectorAll("*")].filter((c) => c.getBoundingClientRect().right > right).slice(0, 3).map((c) => `${c.tagName}.${c.getAttribute("class")?.slice(0, 90)}`).join(" | ")}`;
      }));
      if (wide.length) { bad++; console.log(`✗ ${hanzi} ${width}: barra a lo ancho`, wide); } else console.log(`✓ ${hanzi} ${width}`);
      await page.screenshot({ path: `${out}/${hanzi}-${width}-${colorScheme}.png` });
    }
  }));
  // Valorar desde el frente, desde el revés y con el teclado: guarda, pasa a la siguiente y esta empieza por el frente.
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const ids = levels.map((l) => l.sense_id);
  await page.goto(`${base}/estudiante?repaso=estas&palabras=${ids.join(",")}&ejercicio=tarjeta`);
  await page.waitForFunction(() => Object.keys(document.querySelector(".tar-rates button") ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const at = async (n) => { await page.getByRole("region", { name: `Palabra ${n} de ${ids.length}` }).waitFor(); if (!(await page.locator(".tar-front").count())) { bad++; console.log(`✗ la ${n} no empieza por el frente`); } };
  await at(1);
  await page.locator(".tar-rates button").nth(2).click();
  await at(2);
  await page.getByRole("button", { name: "Ver ficha completa" }).click();
  await page.locator(".tar-rates button").nth(0).click();
  await at(3);
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press("Space");
  await page.locator(".tar-back").waitFor();
  await page.keyboard.press("4");
  await page.locator(".fin").waitFor();
  let saved = [];
  for (let i = 0; i < 20 && saved.length < 3; i++) { await page.waitForTimeout(500); saved = (await db.from("student_events").select("rating").eq("student_id", data.user.id).order("at")).data ?? []; }
  const got = saved.map((r) => r.rating).join();
  if (got !== "3,1,4") bad++;
  console.log(`${got === "3,1,4" ? "✓" : "✗"} se guarda lo valorado: ${got}`);
} finally {
  await browser.close();
  await db.auth.admin.deleteUser(data.user.id);
}
process.exit(bad ? 1 : 0);
