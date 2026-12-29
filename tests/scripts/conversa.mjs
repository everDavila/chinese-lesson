// «Conversa» en /lab contra la base de DESARROLLO, con DeepSeek y la voz de Azure reales (una escena, menos de
// USD 0,02). Alumno temporal que se borra. Recorre la escena del café: avisos, turnos, voz, pinyin, ayuda,
// revisión final, reescribir, lo que se guarda (nunca la conversación) y toma las capturas.
// Uso: node --env-file=.env.dev.local tests/scripts/conversa.mjs [puerto=3092]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3092"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const main = path.dirname(execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim());
const d = new Date();
const dir = path.join(main, "bitacora-capturas", `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
mkdirSync(dir, { recursive: true });
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };
const note = (name, ok, detail) => console.log(`${ok ? "·" : "?"} ${name}${detail === undefined ? "" : ` · ${JSON.stringify(detail)}`}`);

// Frases del alumno: dos con errores típicos, una ilegible y las demás bien.
const LINES = ["我要一个咖啡。", "热的，我要牛奶。", "不要糖，谢谢。", "钱我多少？", "一共多少钱？"];

const email = `conversa-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: "reduce", colorScheme: "light" });
  // Qué se intentó reproducir: los data: son la voz de Azure al vuelo.
  await ctx.addInitScript(() => {
    window.__played = [];
    const orig = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__played.push(this.src.slice(0, 15)); return orig.call(this).catch(() => {}); };
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  page.on("console", (m) => { if (m.type() === "error" && /cannot be a descendant|hydration/i.test(m.text())) check("sin errores de HTML en la consola", false, m.text().slice(0, 120)); });
  const shot = async (name, scheme = "light", full = false) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(dir, `conversa-${name}.png`), fullPage: full });
    await page.emulateMedia({ colorScheme: "light" });
  };
  const noOverflow = async (where) => check(`${where}: nada se sale a lo ancho`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const bubbles = () => page.locator("main span.font-hanzi.text-xl, main p.font-hanzi.text-xl").count();

  await page.goto(`${base}/lab/conversa?nivel=2`);
  await page.getByRole("button", { name: /En un café/ }).click();
  check("sin sesión pide entrar y no deja empezar", (await page.getByRole("link", { name: "Entrar" }).count()) > 0 && (await page.getByRole("button", { name: "Empezar" }).count()) === 0);

  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));

  await page.goto(`${base}/lab/conversa?nivel=2`);
  await page.getByRole("button", { name: /En un café/ }).waitFor();
  check("HSK 2 lista sus 4 escenas", (await page.locator("main ul > li > button").count()) === 4);
  await noOverflow("lista");
  await shot("1-escenas-390");
  await shot("1-escenas-390-oscuro", "dark");
  await page.getByRole("button", { name: /En un café/ }).click();
  await page.getByRole("button", { name: "Empezar" }).waitFor();
  await noOverflow("antes de empezar");
  await shot("2-antes-390");
  await page.getByRole("button", { name: "Empezar" }).click();
  await page.getByText("你好！你想喝什么？").waitFor();
  await page.waitForFunction(() => window.__played.length > 0, null, { timeout: 15_000 }).catch(() => {});
  note("la apertura suena con la voz de Azure", (await page.evaluate(() => window.__played))[0]?.startsWith("data:audio"), await page.evaluate(() => window.__played));

  const field = page.locator("#conversa-line");
  const alert = page.locator("p[role=alert]");
  check("metas: tres tramos y la lista a la vista", (await page.getByText("0 de 3 metas").count()) === 1 && (await page.getByRole("region", { name: "Metas de la conversación" }).locator("li").count()) === 3);
  // Sin IA: letras latinas ofrecen «¿Cómo lo digo?» con lo escrito; un carácter repetido no es una frase.
  await field.fill("un cafe con leche");
  await page.getByRole("button", { name: "Enviar" }).click();
  check("con letras latinas ofrece decirlo en chino", (await page.getByText("Aquí se escribe en caracteres chinos.").count()) === 1);
  await shot("2b-latinas-390");
  await page.getByRole("button", { name: "Ayúdame a decirlo en chino" }).click();
  check("la ayuda se abre con lo que escribió", (await page.locator("#conversa-want").inputValue()) === "un cafe con leche");
  await page.getByRole("button", { name: "Cerrar" }).click();
  await field.fill("侧侧侧侧");
  await page.getByRole("button", { name: "Enviar" }).click();
  check("un carácter repetido no se manda", /no parece una frase/.test(await alert.innerText()));
  await field.fill("");

  const said = [];
  for (const [i, line] of LINES.entries()) {
    const before = await bubbles();
    await field.fill(line);
    const t = Date.now();
    await page.getByRole("button", { name: "Enviar" }).click();
    await page.waitForFunction((n) => document.querySelectorAll("main span.font-hanzi.text-xl, main p.font-hanzi.text-xl").length >= n + 2, before, { timeout: 30_000 });
    const reply = await page.locator("main div:has(> button[aria-expanded]) span.font-hanzi").last().innerText();
    said.push(line);
    console.log(`   ${line} → ${reply} · ${((Date.now() - t) / 1000).toFixed(1)} s`);
    if (i === 0) {
      await page.locator("main button[aria-expanded]").first().click();
      check("al tocar su frase sale el pinyin y qué dice", /Nǐ hǎo/.test(await page.locator("main").innerText()) && /quieres tomar/.test(await page.locator("main").innerText()));
      // Freno 1: la misma frase otra vez no llega a la IA.
      const count = await bubbles();
      await field.fill(line);
      await page.getByRole("button", { name: "Enviar" }).click();
      await page.waitForTimeout(800);
      check("la misma frase otra vez no se manda", (await page.getByText("Ya lo dijiste").count()) === 1 && (await bubbles()) === count);
      await field.fill("");
    }
    if (i === 1) {
      await noOverflow("conversación");
      await shot("3-conversando-390");
      await shot("3-conversando-390-oscuro", "dark");
      await page.getByRole("button", { name: "¿Cómo lo digo?" }).click();
      await page.locator("#conversa-want").fill("Sin azúcar, por favor");
      const h = Date.now();
      await page.getByRole("button", { name: "¿Cómo se dice?" }).click();
      await page.getByText("ASÍ SE DICE").waitFor();
      console.log(`   ayuda: ${await page.locator("form p.font-hanzi").innerText()} · ${((Date.now() - h) / 1000).toFixed(1)} s`);
      check("la ayuda no escribe la frase por el alumno", (await page.getByText("no se copia sola").count()) === 1);
      await shot("4-ayuda-390");
      await page.getByRole("button", { name: "Cerrar" }).click();
    }
    if (line === "钱我多少？") note("con la frase revuelta dice que no entendió", (await page.getByText("No te entendió").count()) > 0);
  }
  const played = await page.evaluate(() => window.__played);
  note("las respuestas suenan con la voz de Azure", played.filter((p) => p.startsWith("data:audio")).length >= LINES.length, played.length);
  const metas = await page.getByText(/\d de 3 metas/).innerText();
  note("metas marcadas", true, metas);
  await shot("5-metas-390");

  await page.getByRole("button", { name: /Terminar/ }).click();
  const r = Date.now();
  await page.getByRole("heading", { name: /Escena (completada|terminada)/ }).waitFor({ timeout: 60_000 });
  console.log(`   revisión · ${((Date.now() - r) / 1000).toFixed(1)} s`);
  const summary = await page.locator("main").first().innerText();
  check("el resumen tiene una entrada por frase", LINES.every((l) => summary.includes(l.replace(/[。？]/, ""))) || LINES.length === (await page.locator("main section").nth(1).locator("div.rounded-xl").count()), summary.slice(0, 400));
  note("corrige 一个咖啡", /一杯咖啡/.test(summary));
  await noOverflow("resumen");
  await shot("6-resumen-390", "light", true);
  await shot("6-resumen-390-oscuro", "dark", true);

  const again = page.getByRole("button", { name: "Escríbela de nuevo" }).first();
  if (await again.count()) {
    const card = page.locator("main div.rounded-xl", { has: again }).first();
    const corrected = (await card.locator("ins").first().locator("xpath=..").innerText()).trim();
    await again.click();
    check("al reescribir, la corregida se tapa", !(await card.innerText()).includes(corrected.replace(/[。？！]/g, "")));
    const input = page.locator("main input[id^=again-]");
    const form = page.locator("main form", { has: page.locator("input[id^=again-]") });
    await input.fill("我");
    await form.getByRole("button", { name: "Comprobar" }).click();
    check("si no es igual, lo dice", (await page.getByText("Todavía no es igual").count()) === 1);
    await shot("7-reescribir-390");
    await input.fill(corrected);
    await form.getByRole("button", { name: "Comprobar" }).click();
    check("bien reescrita", (await page.getByText("✓ Ahora sí").count()) === 1);
  } else note("no hubo frases para reescribir", false);

  await page.waitForTimeout(2000);
  const { data: rows } = await db.from("student_answers").select("*").eq("student_id", student);
  check("lo guardado es del ejercicio conversa, con punto de gramática", rows.every((x) => x.exercise === "conversa" && x.item), rows);
  check("ninguna frase de la conversación queda guardada", !said.some((s) => JSON.stringify(rows).includes(s.replace(/[。？]/, ""))));
  note("respuestas guardadas", true, rows.map((x) => `${x.item}:${x.hit}`));
  const { data: usage } = await db.from("conversa_ai_usage").select("calls").eq("student_id", student);
  check("cuenta las llamadas: 5 turnos, 1 ayuda y la revisión", usage?.[0]?.calls === LINES.length + 2, usage);

  await page.getByRole("button", { name: "Otra escena" }).click();
  check("al volver, la escena sale como hecha si logró las metas", (await page.getByText("Hecha").count()) === (summary.includes("¡Escena completada!") ? 1 : 0));
  for (const l of [1, 3]) {
    await page.goto(`${base}/lab/conversa?nivel=${l}`);
    await page.locator("main ul > li > button").first().waitFor();
    check(`HSK ${l} lista 4 escenas`, (await page.locator("main ul > li > button").count()) === 4);
  }

  // Escalera de ayuda en la escena del compañero: dos frases sin sentido y, al tercer intento, Xiaomo (sin llamar).
  // Depende de que la IA no las entienda: lo que no sale así se anota, no falla.
  await page.goto(`${base}/lab/conversa?nivel=1`);
  await page.getByRole("button", { name: /compañero nuevo/ }).click();
  await page.getByRole("button", { name: "Empezar" }).click();
  for (const line of ["我叫安娜。", "我呢", "去"]) {
    const before = await bubbles();
    await field.fill(line);
    await page.getByRole("button", { name: "Enviar" }).click();
    await page.waitForFunction((n) => document.querySelectorAll("main span.font-hanzi.text-xl, main p.font-hanzi.text-xl").length >= n + 2, before, { timeout: 30_000 });
    console.log(`   ${line} → ${await page.locator("main div:has(> button[aria-expanded]) span.font-hanzi").last().innerText()}`);
  }
  note("cumplió «Di cómo te llamas»", (await page.getByText("1 de 3 metas").count()) === 1);
  note("al segundo fallo lo pregunta de otra forma", (await page.getByText("Te lo preguntó de otra forma.").count()) === 1);
  const calls = (await db.from("conversa_ai_usage").select("calls").eq("student_id", student)).data?.[0]?.calls;
  await field.fill("哦");
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.waitForTimeout(600);
  const xiaomo = (await page.getByText("Xiaomo te ayuda").count()) === 1;
  note("al tercer intento entra Xiaomo con el molde", xiaomo);
  check("el tercer intento no llama a la IA", (await db.from("conversa_ai_usage").select("calls").eq("student_id", student)).data?.[0]?.calls === calls);
  if (xiaomo) {
    await shot("9-xiaomo-390");
    await page.getByRole("button", { name: "Ver un ejemplo" }).click();
    await shot("9-xiaomo-ejemplo-390");
    await shot("9-xiaomo-ejemplo-390-oscuro", "dark");
  }

  // Tope del día: con el alumno en 300 llamadas, el aviso es propio y no invita a reintentar. No llama a la IA.
  await db.from("conversa_ai_usage").update({ calls: 300 }).eq("student_id", student);
  await page.goto(`${base}/lab/conversa?nivel=2`);
  await page.getByRole("button", { name: /En un café/ }).click();
  await page.getByRole("button", { name: "Empezar" }).click();
  await field.fill("我要咖啡。");
  await page.getByRole("button", { name: "Enviar" }).click();
  await page.getByText("Por hoy se acabó la práctica con IA").waitFor();
  check("con el tope del día lo dice, sin «prueba de nuevo»", (await page.getByText("prueba de nuevo").count()) === 0);
  await shot("8-tope-390");
  await shot("8-tope-390-oscuro", "dark");
} catch (e) {
  check("el recorrido terminó", false, e.message.split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  const { error: gone } = await db.auth.admin.deleteUser(student);
  check("el alumno temporal se borró", !gone);
}
console.log(failures.length ? `Fallan ${failures.length}.` : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;
