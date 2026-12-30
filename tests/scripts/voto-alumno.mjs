// Votación del alumno sin cuenta de profesora: crea en la base de DESARROLLO una
// clase temporal con una votación abierta, entra como alumno anónimo, vota y
// saca capturas para la bitácora a 360×640 y 390×844, claro y oscuro. Al final
// borra la clase (y con ella sus votaciones y votos).
// Uso, con `npm run dev:base-dev` en marcha:
//   node --env-file=.env.dev.local tests/scripts/voto-alumno.mjs <puerto>
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const base = `http://localhost:${process.argv[2] ?? "3001"}/es`;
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

const es = JSON.parse(readFileSync("messages/es.json", "utf8")).Vote;
const sense = async (hanzi) => {
  const { data } = await db.from("senses").select("id, words!inner(hanzi)").eq("words.hanzi", hanzi).limit(1);
  return data?.[0]?.id;
};

const { data: lesson } = await db.from("lessons").select("id, teacher_id").limit(1).single();
// La base solo admite códigos sin I, L, O, 0 ni 1 (^[A-HJ-KM-NP-Z2-9]{6}$).
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const code = "VQ" + Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
const { data: session, error } = await db
  .from("class_sessions")
  .insert({ lesson_id: lesson.id, teacher_id: lesson.teacher_id, join_code: code })
  .select("id")
  .single();
if (error) throw error;

let open = null;
const openWord = async (hanzi) => {
  if (open) await db.from("evaluations").update({ status: "closed", closed_at: new Date().toISOString() }).eq("id", open);
  const id = await sense(hanzi);
  if (!id) throw new Error(`No hay sentido para ${hanzi} en la base`);
  const { data } = await db.from("evaluations").insert({ session_id: session.id, sense_id: id }).select("id").single();
  open = data.id;
};

const browser = await chromium.launch();
try {
  for (const scheme of ["light", "dark"]) {
    await openWord("朋友");
    const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, colorScheme: scheme, storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();
    const suffix = scheme === "dark" ? "-oscuro" : "";
    await page.goto(`${base}/live/${code}`);
    await page.getByText("朋友").first().waitFor({ timeout: 30_000 });
    if (scheme === "light") {
      check("antes de votar dice «Elige una opción.»", await page.getByText(es.selectOne).isVisible());
      check("el aviso de anónimo va bajo la pregunta", await page.getByText(es.anonymous).isVisible());
      await page.screenshot({ path: path.join(dir, "voto-1-sin-votar-360.png") });
    }
    await page.getByRole("radio", { name: es.ratings[1] }).click();
    await page.getByText(es.saved).waitFor();
    check(`voto guardado con su aviso (${scheme})`, await page.getByText(es.savedHint).isVisible());
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    check(`entra en 360×640 sin desplazar (${scheme})`, overflow <= 1, overflow);
    await page.screenshot({ path: path.join(dir, `voto-2-guardado-360${suffix}.png`) });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(dir, `voto-2-guardado-390${suffix}.png`) });
    if (scheme === "light") {
      // Cambiar el voto: queda marcada solo la nueva opción.
      await page.getByRole("radio", { name: es.ratings[3] }).click();
      await page.waitForTimeout(800);
      const checked = await page.getByRole("radio", { checked: true }).allInnerTexts();
      check("cambiar el voto deja marcada solo la nueva", checked.length === 1 && checked[0].includes(es.ratings[3]), checked);
      // Palabras de uno y de cuatro caracteres: grandes y en una sola línea.
      for (const [hanzi, name] of [["好", "voto-3-un-caracter-360.png"], ["一模一样", "voto-4-cuatro-caracteres-360.png"]]) {
        try {
          await openWord(hanzi);
        } catch (e) {
          console.log(`· ${e.message}`);
          continue;
        }
        await page.setViewportSize({ width: 360, height: 640 });
        const word = page.locator("p.font-hanzi", { hasText: hanzi });
        await word.waitFor({ timeout: 15_000 });
        const box = await word.boundingBox();
        const size = await word.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
        check(`${hanzi} cabe en una línea`, box.height < size * 1.5 && box.x >= 0 && box.x + box.width <= 360, { box, size });
        check(`${hanzi} sale sin voto marcado`, (await page.getByRole("radio", { checked: true }).count()) === 0);
        await page.screenshot({ path: path.join(dir, name) });
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await db.from("evaluations").delete().eq("session_id", session.id);
  const { error: e } = await db.from("class_sessions").delete().eq("id", session.id);
  check("la clase temporal se borró", !e, e);
}
console.log(failures.length ? `Fallaron: ${failures.join(", ")}` : "Todo bien.");
process.exit(failures.length ? 1 : 0);
