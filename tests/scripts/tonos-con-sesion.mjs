// «Tonos» con sesión, contra la base de DESARROLLO y con un alumno temporal que se borra: las palabras de una tanda de HSK 1 y
// de HSK 2, bien y con un tono cambiado, y cada respuesta guardada con los tonos elegidos y los de la palabra.
// Uso: node --env-file=.env.dev.local tests/scripts/tonos-con-sesion.mjs [puerto=3096] [carpeta de capturas]
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

const [port = "3096", out] = process.argv.slice(2);
const base = `http://localhost:${port}/es`;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const production = readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(\S+)/m)?.[1].replace(/"/g, "");
if (!url || url === production) throw new Error("Esto escribe: solo con --env-file=.env.dev.local");
const db = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const failures = [];
const check = (name, ok, detail) => { console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `: ${JSON.stringify(detail)}`}`); if (!ok) failures.push(name); };

const { data: levels, error: le } = await db.from("word_levels").select("senses(pinyin), words(hanzi)").eq("standard", "hsk-3.0").in("level", [1, 2]);
if (le) throw le;
const readings = new Map();
for (const r of levels) readings.set(r.words.hanzi, [...(readings.get(r.words.hanzi) ?? []), r.senses?.pinyin].filter(Boolean));
const email = `tonos-${crypto.randomUUID()}@example.com`;
const password = crypto.randomUUID();
const { data: created, error } = await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "xuesheng" } });
if (error) throw error;
const student = created.user.id;
const browser = await chromium.launch();
const bare = (s) => s.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c\s’'-]/g, "").normalize("NFC").toLowerCase().split("/")[0];
const toneOf = (s) => { const m = s.normalize("NFD").match(/[\u0304\u0301\u030c\u0300]/)?.[0]; return m ? "\u0304\u0301\u030c\u0300".indexOf(m) + 1 : 5; };
try {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })).newPage();
  page.setDefaultTimeout(40_000);
  page.on("pageerror", (e) => check("sin errores de página", false, e.message));
  await page.goto(`${base}/login`);
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("input[type=password]").press("Enter");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
  const rows = [];
  const syllables = (line) => line.locator(".pin-syl > span:first-child").allTextContents();
  for (const level of [1, 2]) {
    await page.goto(`${base}/estudiante?fuente=hsk-${level}&n=10&ejercicio=tonos`);
    const total = Number((await page.getByText(/^1 \/ \d+$/).textContent()).split("/")[1]);
    for (let i = 0; i < total; i++) {
      await page.locator(".ton-keys").waitFor();
      const shown = (await syllables(page.locator(".pin-line"))).map((t) => t.trim());
      // Los hanzi no se ven: las lecturas posibles salen de las letras.
      const guess = [...readings.values()].flat().find((p) => bare(p) === bare(shown.join("")));
      const marks = guess ? [...guess.split("/")[0].normalize("NFD")].filter((c) => /[\u0304\u0301\u030c\u0300]/.test(c)).length : 0;
      const tones = marks === shown.length ? [...guess.normalize("NFD").matchAll(/[\u0304\u0301\u030c\u0300]/g)].map(([c]) => toneOf(`a${c}`)) : shown.map(() => 4);
      if (i % 3 === 1) tones[0] = tones[0] === 4 ? 3 : 4;
      for (const t of tones) await page.locator(".ton-keys button").nth(t - 1).click();
      if (tones.length > 1) await page.getByRole("button", { name: "Comprobar" }).click();
      const title = await page.getByRole("status").textContent();
      const hanzi = (await page.locator(".pin-word .cua-row").textContent()).trim();
      const answer = (await syllables(page.locator(".pin-syls").last())).map(toneOf);
      const why = await page.locator(".pin-why p").allTextContents();
      rows.push({ hanzi, chosen: tones.join("-"), expected: answer.join("-"), hit: title.includes("¡Bien!"), red: await page.locator(".pin-syl[data-state=wrong]").count() });
      console.log(`   ${hanzi} ${tones.join("-")} / ${answer.join("-")} | ${title.replace(/Siguiente|Terminar|Incorrecto\. /g, "")} | ${why.join(" ")}`);
      if (out && level === 2 && i === 1) for (const theme of ["light", "dark"]) { await page.emulateMedia({ colorScheme: theme }); await page.waitForTimeout(400); await page.screenshot({ path: `${out}/tonos-sesion-390-${theme === "light" ? "claro" : "oscuro"}.png`, style: "nextjs-portal { display: none }" }); }
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
    await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
  }
  check("hay aciertos y fallos", rows.some((r) => r.hit) && rows.some((r) => !r.hit), rows);
  check("acierta solo si coinciden todos los tonos", rows.every((r) => r.hit === (r.chosen === r.expected)), rows.filter((r) => r.hit !== (r.chosen === r.expected)));
  check("en rojo, tantas sílabas como fallos", rows.every((r) => r.red === r.chosen.split("-").filter((t, i) => t !== r.expected.split("-")[i]).length), rows);
  // La app guarda en cola, de una en una: se espera a que termine antes de mirar (y de borrar al alumno).
  let saved = [];
  for (let k = 0; k < 40 && saved.length < rows.length; k++) {
    await page.waitForTimeout(500);
    saved = (await db.from("student_answers").select("hit, error_kind, chosen, expected").eq("student_id", student).eq("exercise", "tonos")).data ?? [];
  }
  check("quedan guardadas todas las respuestas", saved.length === rows.length, saved.length);
  const key = (hit, chosen, expected) => [hit, hit ? "" : chosen, expected].join("|");
  check("con su acierto y sus tonos", saved.map((r) => key(r.hit, r.chosen, r.expected)).sort().join() === rows.map((r) => key(r.hit, r.chosen, r.expected)).sort().join(), saved);
} finally {
  await browser.close();
  const { error: de } = await db.auth.admin.deleteUser(student);
  console.log(de ? `NO se borró el alumno: ${de.message}` : "Alumno temporal borrado.");
}
process.exit(failures.length ? 1 : 0);
