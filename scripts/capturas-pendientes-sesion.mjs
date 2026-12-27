// Capturas pendientes de la bitácora que piden sesión de alumno, a 390 px, claro y oscuro.
// Contra un servidor de DESARROLLO (hanzi-dev). Todo POST va bloqueado (no se guarda nada),
// salvo en la parte «marcar», que hace un solo «Ya la sé» si la cuenta no tiene ninguno.
// Uso: node scripts/capturas-pendientes-sesion.mjs <puerto> [veinte|sonidos|rastreador|fundamentos|vacios]
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3016";
const only = process.argv[3];
const origin = `http://localhost:${port}`;
const base = `${origin}/es/estudiante`;
const dir = "bitacora-capturas/2026-12-27";
const auth = "tests/.auth-dev/alumno.json";
const browser = await chromium.launch();

async function open(scheme, { write = false } = {}) {
  const ctx = await browser.newContext({ storageState: auth, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion: "reduce" });
  if (!write) await ctx.route("**/*", (r) => (r.request().method() === "GET" ? r.fallback() : r.abort()));
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  page.on("pageerror", (e) => console.log("pageerror:", e.message.slice(0, 200)));
  page.on("console", (m) => { if (m.type() === "error" && !/ERR_FAILED|Failed to fetch/.test(m.text())) console.log("console:", m.text().slice(0, 300)); });
  return { ctx, page };
}
/** Guarda la sesión si Supabase rotó el token, para que el archivo no quede vencido. */
async function close(ctx) {
  const state = await ctx.storageState();
  if (state.cookies.some((c) => /auth-token/.test(c.name))) writeFileSync(auth, JSON.stringify(state, null, 2));
  await ctx.close();
}
async function go(page, url) {
  await page.goto(url, { timeout: 120_000 });
  if (/\/(login|entrar)/.test(page.url())) throw new Error(`Sin sesión: ${page.url()}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
}
/** Oculta lo que solo existe en desarrollo y los correos, y toma la captura. */
async function shot(page, name, scheme, opts = {}) {
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *"))
      if (!el.children.length && /[^\s@]+@[^\s@]+\.\w+/.test(el.textContent ?? "")) el.style.filter = "blur(6px)";
  });
  const file = `${dir}/sesion-${name}-390${scheme === "dark" ? "-oscuro" : ""}.png`;
  await page.screenshot({ path: file, ...opts });
  console.log("->", file);
}

/** Juega Emparejar hasta el final. Con `known` acierta a la primera; devuelve lo aprendido. */
async function playPairs(page, known = new Map()) {
  const finished = page.getByRole("heading", { name: "¡Práctica completada!" });
  const skip = page.getByRole("button", { name: /^(Siguiente ronda|Ver el resultado)$/ });
  const left = page.locator("main button[lang='zh-Hans']:enabled"), right = page.locator("main button[lang='es']:enabled");
  await page.locator("main button[lang='zh-Hans']").first().waitFor();
  const tried = new Map();
  for (let guard = 0; guard < 400 && !(await finished.count()); guard++) {
    if (await skip.count()) { await skip.click({ timeout: 1000 }).catch(() => {}); continue; }
    if (!(await left.count())) { await page.waitForTimeout(150); continue; }
    const word = left.first();
    const hanzi = (await word.innerText()).split("\n")[0];
    const options = await right.allInnerTexts();
    const i = known.has(hanzi) ? options.indexOf(known.get(hanzi)) : (tried.get(hanzi) ?? 0) % options.length;
    if (i < 0) throw new Error(`No está el significado de ${hanzi}`);
    const before = await left.count();
    if ((await word.getAttribute("aria-pressed")) !== "true") await word.click();
    await right.nth(i).click();
    await page.waitForTimeout(700);
    if ((await left.count()) < before) known.set(hanzi, options[i]);
    else tried.set(hanzi, (tried.get(hanzi) ?? 0) + 1);
  }
  await finished.waitFor();
  return known;
}

const parts = {
  async veinte() {
    const { ctx, page } = await open("light");
    await go(page, `${base}?ejercicio=emparejar`);
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Alta frecuencia", { exact: true }).click();
    await dialog.getByText("Sigue aquí").waitFor();
    const source = await dialog.locator("input[name=fuente]:checked").inputValue();
    await close(ctx);
    const url = `${base}?fuente=${source}&n=20&ejercicio=emparejar`;
    let known;
    // Primera vuelta para aprender las parejas (nada se guarda: la tanda se repite igual).
    for (const scheme of ["light", "dark"]) {
      const { ctx, page } = await open(scheme);
      if (!known) { await go(page, url); known = await playPairs(page); }
      await go(page, url);
      await playPairs(page, known);
      await page.getByRole("link", { name: "20 palabras más" }).waitFor();
      await page.waitForTimeout(1500);
      await shot(page, "01-final-20-palabras-mas", scheme);
      await close(ctx);
    }
  },

  async sonidos() {
    const url = `${base}?fuente=hsk-1&n=10&ejercicio=sonidos`;
    const known = new Map();
    /** Responde las 10: con lo ya aprendido acierta; si no, toca la primera y aprende la correcta. */
    const play = async (page) => {
      const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
      for (let i = 0; i < 10; i++) {
        const options = page.locator("main ul button");
        await options.first().waitFor();
        const toHanzi = (await page.locator("main h1").innerText()) === "Encuentra el hanzi";
        const prompt = await page.locator(`main span[lang='${toHanzi ? "zh-Latn" : "zh-Hans"}']`).first().textContent();
        const texts = await options.allTextContents();
        await options.nth(Math.max(0, texts.indexOf(known.get(prompt)))).click();
        const answer = (await page.locator("main ul button[aria-label$=', correcta']").getAttribute("aria-label")).replace(", correcta", "");
        known.set(prompt, answer);
        known.set(answer, prompt);
        if (i === 9) return next;
        await next.click();
        await page.waitForTimeout(150);
      }
    };
    // El fallo visto el 2026-12-27: errar entre un tono y el neutro rompe la pantalla final. Se busca eligiendo siempre la primera.
    for (let attempt = 0, broke = false; attempt < 6 && !broke; attempt++) {
      const { ctx, page } = await open("light");
      page.on("pageerror", () => (broke = true));
      await go(page, url);
      known.clear();
      await (await play(page)).click();
      await page.waitForTimeout(2500);
      if (broke) await shot(page, "11-como-se-lee-final-ROTO", "light");
      await close(ctx);
    }
    for (const scheme of ["light", "dark"]) {
      const { ctx, page } = await open(scheme);
      await go(page, url);
      await play(page); // primera vuelta: solo aprende, sin llegar al final
      await close(ctx);
      const second = await open(scheme);
      await go(second.page, url);
      await (await play(second.page)).click();
      const cards = second.page.getByRole("link", { name: /con tarjeta/ });
      await cards.waitFor();
      await second.page.waitForTimeout(1500);
      await shot(second.page, "02-como-se-lee-final-arriba", scheme);
      await cards.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await second.page.waitForTimeout(500);
      await shot(second.page, "03-como-se-lee-final-boton-tarjetas", scheme);
      await close(second.ctx);
    }
  },

  async rastreador() {
    // ¿Ya hay alguna «Ya la sé» en HSK 1? Si no, se marca una (única escritura).
    const tracker = `${origin}/es/aprende/hsk/1?vista=lista&estado=mastered`;
    const rows = (page) => page.locator("[data-word-row]").filter({ hasText: "Ya la sé" });
    let { ctx, page } = await open("light");
    await go(page, tracker);
    const have = await rows(page).count();
    console.log("Ya la sé en HSK 1:", have);
    await close(ctx);
    if (!have) {
      ({ ctx, page } = await open("light", { write: true }));
      await go(page, `${base}?fuente=hsk-1&n=5&ejercicio=tarjeta`);
      const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/estudiante"));
      await page.getByRole("button", { name: /^Ya la sé/ }).click();
      console.log("«Ya la sé» enviado:", (await saved).status());
      await page.waitForTimeout(3000);
      await close(ctx);
    }
    for (const scheme of ["light", "dark"]) {
      ({ ctx, page } = await open(scheme));
      await go(page, tracker);
      await rows(page).first().waitFor();
      await rows(page).first().evaluate((el) => el.scrollIntoView({ block: "center" }));
      await shot(page, "04-rastreador-lista-ya-la-se", scheme);
      await rows(page).first().click();
      const sheet = page.getByRole("dialog");
      await sheet.waitFor();
      await page.waitForTimeout(500);
      await shot(page, "05-rastreador-hoja-ya-la-se", scheme);
      await sheet.getByRole("link").nth(1).click();
      await page.getByRole("button", { name: "Devolver al repaso" }).waitFor({ timeout: 90_000 });
      await page.waitForTimeout(1500);
      await shot(page, "06-ficha-devolver-al-repaso", scheme);
      await go(page, `${origin}/es/aprende/hsk/1?estado=mastered`);
      await page.locator("[data-word-tile]").first().evaluate((el) => el.scrollIntoView({ block: "center" }));
      await shot(page, "07-rastreador-mapa-ya-la-se", scheme);
      await close(ctx);
    }
  },

  async fundamentos() {
    for (const scheme of ["light", "dark"]) {
      const { ctx, page } = await open(scheme);
      await go(page, `${origin}/es/aprende`);
      const group = page.locator("details", { has: page.locator("summary", { hasText: "Primeros pasos" }) });
      await group.locator("summary").click();
      await group.locator("a[href*='que-es-saber-chino']").waitFor();
      await page.locator("#learn-foundations").evaluate((el) => el.scrollIntoView({ block: "start" }));
      await page.evaluate(() => window.scrollBy(0, -90));
      await page.waitForTimeout(600);
      await shot(page, "08-fundamentos-primeros-pasos-abierto", scheme);
      await close(ctx);
    }
  },

  async vacios() {
    // Solo los que la cuenta de prueba tiene vacíos hoy: favoritas y repaso de escritura.
    const screens = [["favoritas", "?repaso=favoritas"], ["escribir-vencidas", "?repaso=1&ejercicio=escribir"]];
    let n = 9;
    for (const [name, path] of screens) {
      for (const scheme of ["light", "dark"]) {
        const { ctx, page } = await open(scheme);
        await go(page, `${base}${path}`);
        console.log(name, "h1:", await page.locator("main h1").first().innerText().catch(() => "?"));
        await shot(page, `${String(n).padStart(2, "0")}-estado-${name}`, scheme);
        await close(ctx);
      }
      n++;
    }
  },
};

for (const [name, run] of Object.entries(parts)) {
  if (only && only !== name) continue;
  console.log(`== ${name}`);
  await run().catch((e) => console.log("FALLO", name, e.message.slice(0, 600)));
}
await browser.close();
