// Prueba: jugar Emparejar con la red cortada y comprobar que lo jugado queda en la cola del
// teléfono y llega a la base al volver la red. Sale con error si algo no cuadra.
//
// Completa, contra la base de DESARROLLO (npm run dev:base-dev y npm run test:sesion:dev alumno):
//   node scripts/prueba-offline-parejas.mjs [puerto=3001]
// Sin guardar nada (npm run dev y la sesión de tests/.auth): bloquea todo envío, también al
// volver la red, así que solo comprueba el juego, la cola y que se intente mandar:
//   node scripts/prueba-offline-parejas.mjs [puerto=3000] --sin-guardar
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const dry = process.argv.includes("--sin-guardar");
const port = process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? (dry ? "3000" : "3001");
const session = dry ? "tests/.auth/alumno.json" : "tests/.auth-dev/alumno.json";
const WORDS = 10; // dos rondas de cinco: así se prueba también el paso solo de una a otra sin red

const failures = [];
const check = (name, ok, detail) => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok || detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  if (!ok) failures.push(name);
};

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ storageState: session, viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", serviceWorkers: "block" });
  let blocked = 0;
  if (dry) await ctx.route("**/*", (r) => (["GET", "HEAD"].includes(r.request().method()) ? r.fallback() : (blocked++, r.abort())));
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);

  await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=${WORDS}&ejercicio=emparejar`, { waitUntil: "load", timeout: 60_000 });
  const left = page.locator("main button[lang='zh-Hans']:enabled");
  const right = page.locator("main button[lang='es']:enabled");
  const solved = page.locator("main button[lang='zh-Hans']:disabled");
  const skip = page.getByRole("button", { name: /^(Siguiente ronda|Ver el resultado)$/ });
  const results = page.getByRole("heading", { name: "¡Práctica completada!" });
  await left.first().or(page.locator("input[type=password]")).first().waitFor({ timeout: 40_000 });
  if (new URL(page.url()).pathname.endsWith("/login")) throw new Error(`La sesión de ${session} no vale en el puerto ${port}. Renuévala: npm run ${dry ? "test:sesion" : "test:sesion:dev"} alumno`);
  // Entrar puede renovar la llave y anular la guardada: se conserva la vigente.
  if (!dry) await ctx.storageState({ path: session });
  // Un toque antes de hidratar se pierde: se espera a que la ficha responda y se suelta.
  for (let i = 0; i < 50 && (await left.first().getAttribute("aria-pressed")) !== "true"; i++) {
    await left.first().click();
    await page.waitForTimeout(150);
  }
  await left.first().click();

  const queue = () => page.evaluate(() => new Promise((res) => {
    const open = indexedDB.open("renshi");
    open.onerror = () => res([]);
    open.onupgradeneeded = () => { open.transaction.abort(); res([]); };
    open.onsuccess = () => {
      const g = open.result.transaction("outbox").objectStore("outbox").getAll();
      g.onsuccess = () => { open.result.close(); res(g.result); };
      g.onerror = () => res([]);
    };
  }));

  // La base se lee con la clave de desarrollo; en --sin-guardar no se consulta.
  const db = dry ? null : devDatabase(await ctx.cookies());
  const before = await db?.events();

  await ctx.setOffline(true);
  check("el navegador está sin red", !(await page.evaluate(() => navigator.onLine)));

  // Se juega probando parejas, y se anota cómo quedó cada palabra: fallada, con pista o a la primera.
  const expected = { wrong: 0, hinted: 0, clean: 0 };
  const play = async (count, { hintFirst = false } = {}) => {
    for (let n = 0; n < count; n++) {
      await left.first().waitFor();
      const inRound = await solved.count();
      const word = left.first();
      await word.click();
      const useHint = hintFirst && n === 0;
      let mistakes = 0;
      if (useHint) {
        await page.getByRole("button", { name: "Pista" }).click();
        await page.locator("main button[lang='es'].border-dashed").click();
      } else {
        const texts = await right.allInnerTexts();
        for (const text of texts) {
          await right.getByText(text, { exact: true }).click();
          await page.waitForTimeout(60);
          if ((await solved.count()) > inRound) break;
          mistakes++;
        }
      }
      if (mistakes) expected.wrong++;
      else if (useHint) expected.hinted++;
      else expected.clean++;
      if (await skip.count()) return;
    }
  };

  await play(5, { hintFirst: true });
  await page.getByText("Ronda 2 de 2", { exact: true }).waitFor({ timeout: 5_000 }).catch(() => {});
  check("la ronda 2 entra sola sin red", (await page.getByText("Ronda 2 de 2", { exact: true }).count()) === 1);
  await play(5);
  await skip.click().catch(() => {});
  await results.waitFor().catch(() => {});
  check("llega al resultado sin red", (await results.count()) === 1);
  check("el resultado cuenta los aciertos a la primera", (await page.getByText(`${expected.clean} de ${WORDS} a la primera`).count()) === 1, expected);

  await page.waitForTimeout(500);
  // La memoria de respuestas va en la misma cola, una por palabra salvo las resueltas con pista.
  const all = await queue();
  const jobs = all.filter((j) => j.kind !== "answer");
  const answers = all.filter((j) => j.kind === "answer").map((j) => j.payload);
  check("la memoria guarda lo fallado y lo acertado, sin las pistas", answers.filter((a) => a.hit).length === expected.clean && answers.filter((a) => !a.hit).length === expected.wrong, { respuestas: answers.length, jugado: expected });
  const kinds = {
    wrong: jobs.filter((j) => j.kind === "event" && j.payload.outcome === "wrong").length,
    hinted: jobs.filter((j) => j.kind === "studied" && j.payload.recognized === false).length,
    clean: jobs.filter((j) => j.kind === "studied" && j.payload.recognized === true).length,
  };
  check("la cola guarda cada palabra como toca (falladas, con pista, a la primera)", JSON.stringify(kinds) === JSON.stringify(expected), { cola: kinds, jugado: expected });
  check("una sola vez cada palabra", new Set(jobs.map((j) => j.payload.senseId)).size === WORDS && jobs.length === WORDS, jobs.length);

  // «Reforzar» no guarda nada.
  await page.getByRole("button", { name: /^Reforzar \d/ }).click();
  await left.first().waitFor();
  await left.first().click();
  await page.getByRole("button", { name: "Pista" }).click();
  await page.locator("main button[lang='es'].border-dashed").click();
  await solved.first().waitFor();
  await page.waitForTimeout(400);
  check("practicar errores no añade nada a la cola", (await queue()).length === all.length);
  if (db) check("sin red, la base no cambia", (await db.events()) === before);

  const blockedOffline = blocked;
  const reconnectedAt = Date.now();
  await ctx.setOffline(false);
  if (dry) {
    for (let i = 0; i < 20 && blocked === blockedOffline; i++) await page.waitForTimeout(250);
    check("al volver la red intenta mandar la cola", blocked > blockedOffline);
    check("si el envío falla, la cola no pierde nada", (await queue()).length === all.length);
  } else {
    for (let i = 0; i < 60 && (await queue()).length > 0; i++) await page.waitForTimeout(500);
    check("al volver la red la cola se vacía", (await queue()).length === 0);
    check("llega un evento por palabra fallada", (await db.events()) - before === expected.wrong, { antes: before, despues: await db.events(), falladas: expected.wrong });
    const due = await db.dueDates(jobs.map((j) => j.payload.senseId));
    // Lo acertado a la primera nunca queda para hoy: la tanda siguiente trae otras palabras.
    const clean = jobs.filter((j) => j.payload.recognized === true).map((j) => j.payload.senseId);
    check("lo acertado a la primera vuelve mañana o después", clean.every((id) => due.get(id) && Date.parse(due.get(id)) >= reconnectedAt + 23.9 * 3600_000), clean.map((id) => due.get(id) ?? null));
  }
} catch (e) {
  console.error(`✗ ${e.message.split("\n")[0]}`);
  failures.push("excepción");
} finally {
  await browser.close();
}
console.log(failures.length ? `Fallan ${failures.length}.` : dry ? "Todo bien (sin comprobar la base)." : "Todo bien.");
process.exitCode = failures.length ? 1 : 0;

/** Lecturas de la base de desarrollo para el alumno de la sesión. */
function devDatabase(cookies) {
  const env = Object.fromEntries(readFileSync(".env.dev.local", "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim()]));
  // El id del alumno sale de la cookie de sesión de Supabase (troceada en .0, .1…).
  const raw = cookies.filter((c) => /auth-token/.test(c.name)).sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.value).join("");
  const token = JSON.parse(raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString("utf8") : decodeURIComponent(raw));
  const get = async (path, init = {}) => {
    const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${path}`, { ...init, headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, ...init.headers } });
    if (!r.ok) throw new Error(`La base respondió ${r.status} en ${path.split("?")[0]}`);
    return r;
  };
  const mine = `student_id=eq.${token.user.id}`;
  return {
    events: async () => Number((await get(`student_events?select=id&${mine}`, { method: "HEAD", headers: { Prefer: "count=exact" } })).headers.get("content-range").split("/")[1]),
    dueDates: async (ids) => new Map((await (await get(`student_word_state?select=sense_id,due_at&skill=eq.recognize&${mine}&sense_id=in.(${ids.join(",")})`)).json()).map((r) => [r.sense_id, r.due_at])),
  };
}
