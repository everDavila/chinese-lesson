// /lab/gramatica con HSK 2 y 3, contra la base de DESARROLLO: cambiar de nivel, respuesta modelo, error típico y cuatro frases con IA
// (≈ USD 0,002 la primera vez; después salen del caché). Alumno temporal que se borra. Deja capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/escribir-hsk23.mjs [puerto=3082]
import { mkdirSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3082"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const shots = "bitacora-capturas/2027-01-01";
mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? "✓" : "✗", what); };

const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = `escribir-hsk23-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => check(false, `error de página: ${e.message}`));
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/lab/gramatica`, { waitUntil: "networkidle" });
  const main = page.locator("main").first();
  const level = (n) => page.getByRole("group", { name: "Nivel" }).getByRole("button", { name: `HSK ${n}` });
  const say = async (point, sentence, expected) => {
    await main.getByRole("combobox").selectOption(point);
    await page.getByLabel("Tu frase en chino").fill(sentence);
    await page.getByRole("button", { name: "Revisar", exact: true }).click();
    const ok = await main.getByText(expected).first().waitFor().then(() => true, () => false);
    check(ok, `${point} · ${sentence} → ${expected}${ok ? "" : `\n${(await main.innerText()).slice(0, 900)}`}`);
  };
  const shot = async (name) => { await page.waitForTimeout(600); await page.screenshot({ path: `${shots}/escribir-hsk23-${name}.png` }); };

  check(/HSK 1 · 12 puntos · 24 frases/.test(await main.innerText()), "HSK 1 sigue igual: 12 puntos, 24 frases");
  await level(2).click();
  check(/HSK 2 · 24 puntos · 24 frases/.test(await main.innerText()), "HSK 2: 24 puntos, 24 frases");
  await say("h2-shi-de", "我是坐地铁来的。", "Coincide con una respuesta modelo.");
  await say("h2-de-estado", "爷爷游泳得很好", /se repite el verbo/);
  await say("h2-suiran-danshi", "房间虽然小可是很舒服", "¡Bien! Otra forma correcta.");
  await level(3).click();
  check(/HSK 3 · 30 puntos · 30 frases/.test(await main.innerText()) && /^1 \/ 30$/m.test(await main.innerText()), "HSK 3: 30 puntos, desde la primera");
  check((await page.getByLabel("Tu frase en chino").inputValue()) === "", "al cambiar de nivel se vacía la frase");
  await page.waitForTimeout(600);
  const on = await page.getByRole("group", { name: "Nivel" }).getByRole("button").evaluateAll((all) => all.map((b) => [b.getAttribute("aria-pressed"), getComputedStyle(b).backgroundColor, b.offsetHeight]));
  check(on[2][0] === "true" && on[0][1] === on[1][1] && on[1][1] !== on[2][1], "solo HSK 3 queda marcado");
  check(on.every((b) => b[2] >= 44), `botones de nivel de ${on[0][2]} px`);
  await shot("despues-hsk3-390");
  await say("h3-ba", "请把菜单我给", /Detrás de 给/);
  await say("h3-bei", "我的啤酒被他喝光了", "¡Bien! Otra forma correcta.");
  await shot("despues-bien-390");
  await say("h3-yiyang", "弟弟和我一样大", "Casi: cambia el sentido.");
  await say("h3-you-zai", "爷爷又最近住院了", "Revisa esto.");
  await shot("despues-mal-390");
  for (const [w, scheme, name] of [[360, "light", "despues-360"], [1280, "dark", "despues-1280-oscuro"]]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.emulateMedia({ colorScheme: scheme });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `sin desborde a ${w} px`);
    await shot(name);
  }
} catch (e) {
  check(false, `no terminó: ${e.message.split("\n")[0]}`);
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(created.user.id);
  console.log(`alumno temporal ${gone ? "SIN BORRAR" : "borrado"} · ${bad} fallos`);
}
process.exitCode = bad ? 1 : 0;
