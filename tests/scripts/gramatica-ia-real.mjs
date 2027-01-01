// La IA de Gramática en Practicar, de verdad: 24 frases (una por consigna) contra la base de DESARROLLO y DeepSeek real
// (≈ USD 0,01; lo ya guardado en el caché no llama). Alumno temporal que se borra. Dice si la IA responde, cuánto tarda y si acierta.
// Las explicaciones hay que leerlas. Uso: node --env-file=.env.dev.local tests/scripts/gramatica-ia-real.mjs [puerto=3082]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3082"}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const prompts = JSON.parse(readFileSync(new URL("../../contenido/gramatica-hsk1-piloto.json", import.meta.url), "utf8")).points.flatMap((p) => p.prompts);

// [frase, lo esperado]: bien = otra forma correcta · estructura = correcta sin la pieza pedida · sentido · mal
const CASES = {
  "xiang-yao-1": ["我很想去中国。", "bien"], "xiang-yao-2": ["我想米饭吃。", "mal"], "hen-adjetivo-1": ["我的女老师很好。", "bien"], "hen-adjetivo-2": ["这个苹果是很大。", "mal"],
  "dou-1": ["我们全都是朋友。", "bien"], "dou-2": ["都我爸爸妈妈是老师。", "mal"], "zai-lugar-1": ["我学习中文在家。", "mal"], "zai-lugar-2": ["我爸爸在学校工作。", "sentido"],
  "mei-1": ["我昨天不去学校。", "mal"], "mei-2": ["我朋友没来了。", "mal"], "le-completado-1": ["我买了两杯子。", "mal"], "le-completado-2": ["昨天我看了一部电影。", "bien"],
  "ma-1": ["您是不是老师？", "estructura"], "ma-2": ["你喜不喜欢喝茶？", "estructura"], "v-bu-v-1": ["你明天去不去学校吗？", "mal"], "v-bu-v-2": ["你有时间没有？", "estructura"],
  "ba-sugerencia-1": ["咱们去吃饭吧。", "bien"], "ba-sugerencia-2": ["你是老师吧？", "sentido"], "liangci-1": ["我有三个书。", "mal"], "liangci-2": ["请给我一杯水。", "bien"],
  "liandong-1": ["我吃饭去饭店。", "mal"], "liandong-2": ["我朋友学习来中国。", "mal"], "qing-buyao-1": ["别看手机。", "estructura"], "qing-buyao-2": ["您请坐。", "bien"],
};
const read = (t) => (/Otra forma correcta/.test(t) ? "bien" : /Bien dicho, pero/.test(t) ? "estructura" : /cambia el sentido/.test(t) ? "sentido" : /Revisa esto|^Incorrecto/.test(t) ? "mal" : /No pude revisarla/.test(t) ? "sin respuesta" : "no fue a la IA");

const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const email = `gramatica-ia-${Date.now()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
let bad = 0;
const times = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(20_000);
  page.on("pageerror", (e) => { bad++; console.log("✗ error de página:", e.message); });
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  await page.goto(`${base}/estudiante?ejercicio=gramatica&n=24`, { waitUntil: "networkidle" });
  const done = new Set();
  while (done.size < prompts.length) {
    const field = page.getByLabel("Tu frase en chino");
    await field.waitFor();
    const text = await page.locator("main").first().innerText();
    const p = prompts.filter((x) => text.includes(x.es)).sort((a, b) => b.es.length - a.es.length)[0];
    if (!p || done.has(p.id)) throw new Error(`consigna inesperada: ${p?.id ?? text.slice(0, 200)}`);
    done.add(p.id);
    const [sentence, expected] = CASES[p.id];
    await field.fill(sentence);
    const t = Date.now();
    await page.getByRole("button", { name: "Comprobar" }).click();
    const next = page.getByRole("button", { name: /^(Siguiente|Continuar|Seguir|Terminar|Ver resultados)/ });
    await next.first().waitFor();
    const ms = Date.now() - t;
    const said = (await page.getByRole("status").last().innerText()).replace(/\s+/g, " ");
    const got = read(said);
    if (got !== "no fue a la IA") times.push(ms);
    if (got !== expected) bad++;
    console.log(`${got === expected ? "✓" : "✗"} ${p.id} · ${p.es} → ${sentence} · ${got}${got === expected ? "" : ` (esperaba ${expected})`} · ${ms} ms\n     ${(await page.locator("main").first().innerText()).replace(/\s+/g, " ").slice(0, 420)}`);
    await next.first().click();
  }
} catch (e) {
  bad++;
  console.log("✗ no terminó:", e.message.split("\n").slice(0, 4).join(" "));
} finally {
  await browser.close();
  const { data: usage } = await db.from("grammar_ai_usage").select("calls").eq("student_id", student);
  const { error: gone } = await db.auth.admin.deleteUser(student);
  times.sort((a, b) => a - b);
  console.log(`\nLlamadas a la IA: ${usage?.[0]?.calls ?? 0} · espera mediana ${times[times.length >> 1]} ms, máxima ${times.at(-1)} ms · alumno temporal ${gone ? "SIN BORRAR" : "borrado"} · ${bad} por mirar`);
}
process.exitCode = bad ? 1 : 0;
