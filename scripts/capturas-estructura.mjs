// Pantalla de Ordena ya corregida en el piloto de Gramática por niveles (/es/lab/gramatica-niveles, sin sesión),
// con las tres frases que estrenan «Estructura de la frase». Acierta y falla cada una, abre «Descompón», comprueba
// y captura. `antes` solo captura (sirve para la pantalla anterior); `despues` además comprueba.
// Uso: node scripts/capturas-estructura.mjs <antes|despues> [puerto] [carpeta-de-salida]
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const moment = process.argv[2] ?? "despues";
const port = process.argv[3] ?? "3082";
const out = process.argv[4] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
mkdirSync(out, { recursive: true });
const FRASES = [
  { slug: "hen", point: "很 + adjetivo: el adjetivo no lleva 是", es: "Ese libro es muy bueno.", ok: ["那", "本", "书", "非常", "好看"], mal: ["那", "本", "书", "好看", "非常"], bloques: ["De qué hablas", "Cuánto", "Cómo es"] },
  { slug: "le", point: "verbo + 了: acción completada", es: "El niño se comió seis baozi.", ok: ["孩子", "吃", "了", "六", "个", "包子"], mal: ["孩子", "吃", "六", "了", "个", "包子"], bloques: ["Quién", "Acción + 了", "Cuántos y qué"] },
  { slug: "zai", point: "在 + lugar + verbo", es: "Ella compra cosas en la tienda.", ok: ["她", "在", "店", "里", "买", "东西"], mal: ["她", "在", "里", "店", "买", "东西"], bloques: ["Quién", "Dónde", "Qué hace"] },
];
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(f, right, scheme, width) {
  const at = `${f.slug} ${right ? "acierto" : "fallo"} ${scheme} ${width}`;
  const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), scheme);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (e) => check(false, `${at}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && check(false, `${at}: ${m.text().slice(0, 200)}`));
  // La tanda es al azar (10 del punto): se avanza, o se vuelve a empezar, hasta que salga la frase.
  const target = page.locator("main").getByText(f.es, { exact: true });
  for (let tries = 0, found = false; !found; tries++) {
    if (tries === 8) throw new Error("no sale la frase");
    await page.goto(`http://localhost:${port}/es/lab/gramatica-niveles`, { timeout: 90_000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForLoadState("networkidle").catch(() => {});
    // La pantalla nueva tiene su propio acceso; para la anterior hay que cazar la frase en su punto.
    if (moment === "despues") await page.getByRole("button", { name: /^Probar la pantalla nueva/ }).click();
    else {
      await page.getByRole("button", { name: f.point, exact: true }).click();
      await page.getByRole("button", { name: "Empezar" }).click();
    }
    for (let i = 0; i < 10; i++) {
      const order = (await page.locator("h1").first().innerText()) === "Ordena la frase";
      if (order && (await target.count())) { found = true; break; }
      if (order) {
        const bank = page.locator('[aria-label="Palabras"] button');
        while (await bank.count()) await bank.first().click();
        await page.getByRole("button", { name: "Comprobar" }).click();
      } else await page.locator("main ul button").first().click();
      await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
    }
  }
  const shot = (what) => page.screenshot({ path: `${out}/37-estructura-${f.slug}-${right ? "acierto" : "fallo"}-${what}-${width}${scheme === "dark" ? "-oscuro" : ""}-${moment}.png` });
  const fits = async (what) => check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${at}: desborda ${what}`);
  for (const zh of right ? f.ok : f.mal) await page.getByRole("button", { name: `Poner ${zh}`, exact: true }).click();
  await page.getByRole("button", { name: "Comprobar" }).click();
  await page.getByRole("button", { name: "Descompón", exact: true }).waitFor();
  await page.mouse.move(0, 0);
  await shot("cerrado");
  await fits("cerrado");
  if (moment === "despues") {
    check(await page.getByText(right ? "Respuesta correcta" : "No era ese orden", { exact: true }).isVisible(), `${at}: no dice el resultado`);
    check((await page.getByText("El orden correcto", { exact: true }).count()) === (right ? 0 : 1), `${at}: orden correcto`);
    check((await page.getByText("Recuerda", { exact: true }).count()) === 0, `${at}: «Recuerda» sale sin pedirlo`);
  }
  await page.getByRole("button", { name: "Descompón", exact: true }).click();
  await page.waitForTimeout(300);
  await shot("abierto");
  if (moment === "despues") {
    const box = page.getByRole("region", { name: "Descompón" });
    check((await box.locator("[data-papel]").allInnerTexts()).join("|") === f.bloques.join("|"), `${at}: bloques`);
    const tiles = box.locator("button[aria-pressed]");
    check((await tiles.count()) === f.ok.length, `${at}: fichas`);
    const said = new Set();
    for (let k = 0; k < f.ok.length; k++) { await tiles.nth(k).click(); said.add(await box.locator("[aria-live]").innerText()); }
    check(said.size === f.ok.length, `${at}: cada palabra tiene su explicación`);
    // Ninguna ficha parte su palabra en dos líneas ni se sale.
    check(await tiles.evaluateAll((bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)), `${at}: ficha desbordada`);
    check(await box.getByText("Recuerda", { exact: true }).isVisible(), `${at}: falta «Recuerda»`);
    const more = box.getByRole("button", { name: "Más frases con esta estructura" });
    check((await box.locator("li[data-ejemplo]").count()) === 0, `${at}: ejemplos abiertos de entrada`);
    await more.click();
    check((await box.locator("li[data-ejemplo]").count()) === 2, `${at}: ejemplos`);
    await fits("abierto");
    await more.evaluate((b) => scrollTo(0, b.getBoundingClientRect().top + scrollY - 200));
    await shot("ejemplos");
    await page.getByRole("button", { name: "Cerrar", exact: true }).click();
    check((await box.count()) === 0, `${at}: no cierra`);
  }
  await ctx.close();
}
const jobs = FRASES.flatMap((f) => [[f, true, "light", 390], [f, false, "dark", 390]]);
jobs.push([FRASES[0], true, "dark", 390], [FRASES[0], false, "light", 390], [FRASES[2], false, "light", 1366]);
if (moment === "despues") jobs.push(...FRASES.map((f) => [f, false, "light", 360]));
const worker = async () => { for (let j; (j = jobs.shift()); ) await run(...j).catch((e) => check(false, `${j[0].slug}: ${e.message.slice(0, 300)}`)); };
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
