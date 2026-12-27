// Capturas de Practicar para la bitácora: mismos estados antes y después de
// sacar la sesión, la carcasa y la opción de respuesta a componentes comunes.
// Uso: node tests/scripts/capturas-practicar-componentes.mjs antes|despues [puerto] [ejercicios] [primer número]
//   ejercicios: lista separada por comas de ?p= del piloto (por defecto elegir,oir)
//   admite: elegir, oir, completar (opciones), pinyin (escribir), tonos (tono por sílaba),
//   ordenar (fichas), parejas (rondas), gramatica (escribir en hanzi)
// Sin sesión ni base de escritura: usa /lab/xiaomo/pilot (signedIn = false).
// Guarda en <checkout principal>/bitacora-capturas/AAAA-MM-DD/ (ignorada por git).
// No depende de clases CSS (cambian entre antes y después): la respuesta correcta se
// lee del panel de resultado.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [mode = "despues", port = "3017", list = "elegir,oir", first = "10"] = process.argv.slice(2);
const base = `http://localhost:${port}/es/lab/xiaomo/pilot?p=`;
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const day = new Date().toISOString().slice(0, 10);
const dir = path.join(path.dirname(common), "bitacora-capturas", day);
mkdirSync(dir, { recursive: true });

const browser = await chromium.launch();
const report = [];
let n = Number(first);

const panel = (page) => page.locator('[role="status"][aria-live="polite"]').last();
const panelTitle = async (page) => (await panel(page).locator("p").first().innerText()).trim();
const isRight = (title) => /bien!$/i.test(title) && !/sílabas/.test(title);
const nextButton = (page) => panel(page).getByRole("button", { name: /Siguiente|Terminar/ });

// Tono de una sílaba con marca (ā á ǎ à); sin marca, neutro.
const toneOf = (syllable) => {
  const marks = { "̄": 1, "́": 2, "̌": 3, "̀": 4 };
  for (const ch of syllable.normalize("NFD")) if (marks[ch]) return marks[ch];
  return 5;
};

// Cómo se responde cada ejercicio: `wrong`/`right` dejan la pregunta corregida;
// `any` responde lo que sea (para llegar al final).
const STRATEGY = {
  options: {
    ready: (page) => page.locator("main ul button").first().waitFor(),
    count: (page) => page.locator("main ul button").count(),
    pick: (page, i) => page.locator("main ul button").nth(i).click(),
  },
  pinyin: {
    ready: (page) => page.locator("#pinyin-answer").waitFor(),
    type: async (page, text) => {
      await page.locator("#pinyin-answer").fill(text);
      await page.getByRole("button", { name: "Comprobar" }).click();
    },
  },
  tonos: {
    ready: (page) => page.locator("main fieldset button").first().waitFor(),
    answer: async (page, tones) => {
      const sets = page.locator("main fieldset");
      const k = await sets.count();
      for (let s = 0; s < k; s++) await sets.nth(s).locator("button").nth((tones[s] ?? 1) - 1).click();
      const check = page.getByRole("button", { name: "Comprobar" });
      if (k > 1) await check.click();
      return k;
    },
    correct: async (page) => {
      const segs = await panel(page).locator('span[lang="zh-Latn"] > span').allInnerTexts();
      return segs.filter((s) => /\p{L}/u.test(s)).map(toneOf);
    },
  },
  ordenar: {
    ready: (page) => page.locator('[aria-label="Palabras"] button').first().waitFor(),
    // Coloca las fichas en el orden del banco (desordenado: casi siempre mal).
    any: async (page) => {
      const bank = page.locator('[aria-label="Palabras"] button');
      while (await bank.count()) await bank.first().click();
      await page.getByRole("button", { name: "Comprobar" }).click();
    },
    // Arma la frase que dio el panel: en cada paso, la ficha con que empieza lo que falta.
    build: async (page, sentence) => {
      let rest = sentence;
      const bank = page.locator('[aria-label="Palabras"] button');
      while (await bank.count()) {
        const texts = await bank.locator('span[lang="zh-Hans"]').allInnerTexts();
        const i = texts.findIndex((t) => rest.startsWith(t));
        await bank.nth(i < 0 ? 0 : i).click();
        rest = rest.slice(i < 0 ? 0 : texts[i].length);
      }
      await page.getByRole("button", { name: "Comprobar" }).click();
    },
    sentence: async (page) => (await panel(page).locator('p[lang="zh-Hans"]').first().innerText()).trim(),
  },
  parejas: {
    ready: (page) => page.locator("main ul button").first().waitFor(),
    left: (page) => page.locator("main .grid > ul").nth(0).locator("button:not([disabled])"),
    right: (page) => page.locator("main .grid > ul").nth(1).locator("button:not([disabled])"),
    // Toca la primera palabra libre, pide pista y devuelve el significado correcto.
    meaningOfFirst: async (page) => {
      await STRATEGY.parejas.left(page).first().click();
      await page.getByRole("button", { name: "Pista" }).click();
      const hint = await page.getByText(/^Pista: /).innerText();
      return hint.split(" — ").slice(1).join(" — ").trim();
    },
    // Resuelve la ronda en curso sin fallos (con pistas).
    solveRound: async (page) => {
      for (let guard = 0; guard < 12 && (await STRATEGY.parejas.left(page).count()); guard++) {
        const meaning = await STRATEGY.parejas.meaningOfFirst(page);
        await STRATEGY.parejas.right(page).filter({ hasText: meaning }).first().click();
      }
    },
  },
  gramatica: {
    ready: (page) => page.locator("#grammar-answer").waitFor(),
    type: async (page, text) => {
      await page.locator("#grammar-answer").fill(text);
      await page.getByRole("button", { name: "Comprobar" }).click();
    },
    model: async (page) => (await panel(page).locator('ul[lang="zh-Hans"] li').first().innerText()).trim(),
  },
};
const KINDS = { pinyin: "pinyin", tonos: "tonos", ordenar: "ordenar", parejas: "parejas", gramatica: "gramatica" };
const kind = (p) => KINDS[p] ?? "options";

async function open(p, scheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
  await page.goto(base + p, { waitUntil: "networkidle" });
  await STRATEGY[kind(p)].ready(page);
  return { ctx, page, errors };
}

async function shot(page, name, errors, wait = 500) {
  await page.waitForTimeout(wait);
  const file = `${String(n++).padStart(2, "0")}-practicar-${name}-${mode}.png`;
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.screenshot({ path: path.join(dir, file) });
  report.push({ file, overflow, errors: errors.length });
}

// Deja la pantalla con una respuesta acertada y otra fallada; captura ambas.
async function rightAndWrong(p, scheme, tag) {
  const s = STRATEGY[kind(p)];
  if (kind(p) === "options") {
    let { ctx, page, errors } = await open(p, scheme);
    const total = await s.count(page);
    const got = {};
    for (let i = 0; i < total && !(got.bien && got.mal); i++) {
      if (i > 0) {
        await ctx.close();
        ({ ctx, page, errors } = await open(p, scheme));
      }
      await s.pick(page, i);
      const k = isRight(await panelTitle(page)) ? "bien" : "mal";
      if (got[k]) continue;
      got[k] = true;
      await shot(page, `${tag}-${k}`, errors);
    }
    await ctx.close();
    return;
  }
  if (kind(p) === "pinyin") {
    let { ctx, page, errors } = await open(p, scheme);
    await s.type(page, "zzz");
    await shot(page, `${tag}-mal`, errors);
    const answer = (await panel(page).locator('span[lang="zh-Latn"]').first().innerText()).trim();
    await ctx.close();
    ({ ctx, page, errors } = await open(p, scheme));
    await s.type(page, answer);
    await shot(page, `${tag}-bien`, errors);
    await ctx.close();
    return;
  }
  if (kind(p) === "ordenar") {
    let { ctx, page, errors } = await open(p, scheme);
    await s.any(page);
    const firstRight = isRight(await panelTitle(page));
    await shot(page, `${tag}-${firstRight ? "bien" : "mal"}`, errors);
    const sentence = await s.sentence(page);
    await ctx.close();
    if (!firstRight) {
      ({ ctx, page, errors } = await open(p, scheme));
      await s.build(page, sentence);
      await shot(page, `${tag}-bien`, errors);
      await ctx.close();
    }
    return;
  }
  if (kind(p) === "parejas") {
    // mal: una pareja que no coincide (el rojo dura 700 ms: captura enseguida).
    let { ctx, page, errors } = await open(p, scheme);
    const meaning = await s.meaningOfFirst(page);
    await s.right(page).filter({ hasNotText: meaning }).first().click();
    await shot(page, `${tag}-mal`, errors, 100);
    await ctx.close();
    // bien: una ronda entera sin fallos.
    ({ ctx, page, errors } = await open(p, scheme));
    await s.solveRound(page);
    await shot(page, `${tag}-bien`, errors);
    await ctx.close();
    return;
  }
  if (kind(p) === "gramatica") {
    let { ctx, page, errors } = await open(p, scheme);
    await s.type(page, "我");
    await shot(page, `${tag}-mal`, errors);
    const model = await s.model(page);
    await ctx.close();
    ({ ctx, page, errors } = await open(p, scheme));
    await s.type(page, model);
    await shot(page, `${tag}-bien`, errors);
    await ctx.close();
    return;
  }
  // tonos: primero todo tono 1; según salga, la otra captura con los tonos leídos del panel.
  let { ctx, page, errors } = await open(p, scheme);
  await s.answer(page, []);
  const firstRight = isRight(await panelTitle(page));
  await shot(page, `${tag}-${firstRight ? "bien" : "mal"}`, errors);
  const correct = await s.correct(page);
  await ctx.close();
  ({ ctx, page, errors } = await open(p, scheme));
  await s.answer(page, firstRight ? correct.map((t) => (t === 1 ? 2 : 1)) : correct);
  await shot(page, `${tag}-${firstRight ? "mal" : "bien"}`, errors);
  await ctx.close();
}

async function toTheEnd(p, page) {
  const s = STRATEGY[kind(p)];
  for (let guard = 0; guard < 80; guard++) {
    if (await page.getByRole("heading", { name: "¡Práctica completada!" }).count()) break;
    if (kind(p) === "options") await s.pick(page, 0);
    else if (kind(p) === "pinyin") await s.type(page, "zzz");
    else if (kind(p) === "ordenar") await s.any(page);
    else if (kind(p) === "gramatica") await page.getByRole("button", { name: "No sé" }).click();
    else if (kind(p) === "parejas") await s.solveRound(page);
    else await s.answer(page, []);
    await panel(page).getByRole("button", { name: /Siguiente|Terminar|Repasar los fallos/ }).click();
  }
  await page.getByRole("heading", { name: "¡Práctica completada!" }).waitFor();
}

for (const p of list.split(",")) {
  for (const scheme of ["light", "dark"]) {
    const tag = `${p}-${scheme === "dark" ? "oscuro" : "claro"}`;
    let { ctx, page, errors } = await open(p, scheme);
    await shot(page, `${tag}-pregunta`, errors);
    await ctx.close();
    await rightAndWrong(p, scheme, tag);
    if (scheme === "light") {
      ({ ctx, page, errors } = await open(p, scheme));
      await toTheEnd(p, page);
      await shot(page, `${tag}-final`, errors);
      await ctx.close();
    }
  }
}
await browser.close();
console.log(dir);
console.table(report);
