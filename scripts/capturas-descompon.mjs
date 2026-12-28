// «Descompón» en el piloto de Gramática por niveles (/es/lab/gramatica-niveles, sin sesión): una tanda de
// cada punto, a 390 px. En cada frase comprueba que no se ofrece antes de responder, que el botón no queda
// tapado, que salen todas las piezas, que tocarlas cambia la explicación y que nada desborda.
// Captura las frases de SHOTS que salgan (la tanda es al azar), en claro y oscuro.
// Uso: node scripts/capturas-descompon.mjs [puerto] [carpeta-de-salida] [ancho]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3082";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const frases = JSON.parse(readFileSync("contenido/gramatica/descompon-hsk-1.json", "utf8")).frases;
const points = JSON.parse(readFileSync("contenido/gramatica/hsk-1.json", "utf8")).points;
const textOf = (f) => f.piezas.map((p) => p.zh).join("");
const WIDTH = Number(process.argv[4] ?? 390);
const SHOTS = new Set(["liangci-ordena-1", "liangci-elige-2", "liangci-al-reves-2", "v-bu-v-elige-4", "qing-buyao-elige-4", "mei-ordena-3", "hen-adjetivo-al-reves-1", "zai-lugar-elige-5", "ma-ordena-7"]);
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const seen = new Set();
const reminders = new Set();
const browser = await chromium.launch();

async function run(point, scheme) {
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 844 }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), scheme);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8_000);
  page.on("pageerror", (e) => check(false, `${point.id}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && check(false, `${point.id}: ${m.text().slice(0, 200)}`));
  await page.goto(`http://localhost:${port}/es/lab/gramatica-niveles`, { timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForLoadState("networkidle").catch(() => {});
  // Los temas están plegados por familias: se abren todas antes de buscar el tema.
  const closed = page.locator('main button[aria-expanded="false"]');
  for (let n = await closed.count(); n > 0; n--) await closed.first().click();
  await page.getByRole("button", { name: point.title, exact: true }).click();
  await page.getByRole("button", { name: /^Practicar \d+ ejercicios$/ }).click();
  const total = Number((await page.getByText(/^\d\d \/ \d+$/).innerText()).split("/")[1]);
  for (let i = 0; i < total; i++) {
    const at = `${point.id} ${i + 1}`;
    check((await page.getByRole("button", { name: "Descompón" }).count()) === 0, `${at}: se ofrece antes de responder`);
    if ((await page.locator("h1").first().innerText()) === "Ordena la frase") {
      const bank = page.locator('[aria-label="Palabras"] button');
      while (await bank.count()) await bank.first().click();
      await page.getByRole("button", { name: "Comprobar" }).click();
    } else await page.locator("main ul button").first().click();
    const button = page.getByRole("button", { name: "Descompón" });
    check(await button.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `${at}: el botón queda tapado`);
    await button.click();
    const box = page.getByRole("region", { name: "Descompón" });
    const tiles = box.locator("button[aria-pressed]");
    const pieces = await tiles.evaluateAll((bs) => bs.map((b) => b.querySelector("[lang='zh-Hans']").textContent));
    const f = frases.find((x) => x.piezas.filter((p) => p.etiqueta).map((p) => p.zh).join("|") === pieces.join("|"));
    check(!!f, `${at}: piezas ${pieces.join(" ")}`);
    if (!f) break;
    seen.add(f.id);
    const noteHeights = new Set();
    for (const [k, p] of f.piezas.filter((x) => x.etiqueta).entries()) {
      await tiles.nth(k).click();
      check((await box.locator("[aria-live]").innerText()).includes(p.aqui), `${f.id}: no explica ${p.zh}`);
      const at2 = await box.evaluate((el) => {
        const w = el.querySelector('[aria-pressed="true"]').getBoundingClientRect(), n = el.querySelector(".fra-note"), r = n.getBoundingClientRect();
        return { height: Math.round(r.height), off: Math.abs(w.left + w.width / 2 - r.left - parseFloat(n.style.getPropertyValue("--x"))), small: [...el.querySelectorAll("button")].filter((b) => b.offsetWidth < 44 || b.offsetHeight < 44).length };
      });
      noteHeights.add(at2.height);
      check(at2.off < 1.5, `${f.id}: la nota no señala ${p.zh}`);
      check(!at2.small, `${f.id}: ${at2.small} botones de menos de 44 px`);
    }
    check(noteHeights.size === 1, `${f.id}: la nota cambia de alto`);
    check((await box.locator("[data-papel]").allInnerTexts()).join("|") === f.bloques.map((b) => b.papel).join("|"), `${f.id}: bloques`);
    const reminder = box.getByText("Recuerda", { exact: true }).locator("..");
    check((await reminder.count()) === 1, `${f.id}: falta «Recuerda»`);
    if (!reminders.has(point.id)) {
      reminders.add(point.id);
      await reminder.screenshot({ path: `${out}/39-recuerda-${point.id}-${WIDTH}${scheme === "dark" ? "-oscuro" : ""}-despues.png`, style: ".sticky,.fixed{display:none!important}" });
    }
    // Ninguna palabra ni papel se sale de su sitio ni se parte: el hanzi va en una línea.
    const bad = await box.evaluate((el) => [...el.querySelectorAll("button[aria-pressed], button[aria-pressed] span, [data-papel]")].filter((x) => {
      const r = document.createRange(); r.selectNodeContents(x);
      const t = r.getBoundingClientRect(), b = (x.closest("button") ?? x).getBoundingClientRect();
      return t.left < b.left - 1 || t.right > b.right + 1 || (x.lang === "zh-Hans" && t.height > parseFloat(getComputedStyle(x).fontSize) * 2);
    }).map((x) => x.textContent));
    check(!bad.length, `${f.id}: se sale ${bad.join(", ")}`);
    if (SHOTS.has(f.id)) await box.screenshot({ path: `${out}/38-bloques-${f.id}-${WIDTH}${scheme === "dark" ? "-oscuro" : ""}-despues.png`, style: ".sticky,.fixed{display:none!important}" });
    if (f.ejemplos.length) await box.getByRole("button", { name: "Más frases con esta estructura" }).click();
    check((await box.locator("li[data-ejemplo]").count()) === f.ejemplos.length, `${f.id}: ejemplos`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${f.id}: desborda`);
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await ctx.close();
}
const jobs = points.map((p, i) => [p, i % 2 ? "dark" : "light"]);
const worker = async () => { for (let j; (j = jobs.shift()); ) await run(...j).catch((e) => check(false, `${j[0].id}: ${e.message.slice(0, 300)}`)); };
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
console.log(`frases abiertas ${seen.size}/${frases.length}; sin salir en esta pasada: ${frases.filter((f) => !seen.has(f.id)).map(textOf).join(" ")}`);
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
