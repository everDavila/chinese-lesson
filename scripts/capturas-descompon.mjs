// «Descompón» en el piloto de Gramática por niveles (/es/lab/gramatica-niveles, sin sesión): recorre las
// frases de la muestra, comprueba que cada una se abre con todas sus piezas, que tocarlas cambia la
// explicación y que nada desborda, y captura una de cada tipo antes de abrir y abierta.
// Uso: node scripts/capturas-descompon.mjs [puerto] [carpeta-de-salida]
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = process.argv[2] ?? "3077";
const out = process.argv[3] ?? "d:/reposGIT/chinese-lesson/bitacora-capturas/2026-12-27";
const frases = JSON.parse(readFileSync("contenido/gramatica/descompon-hsk-1.json", "utf8")).frases;
const byText = new Map(frases.map((f) => [f.piezas.map((p) => p.zh).join(""), f]));
const SHOTS = { "ma-ordena-2": "ordena", "dou-elige-2": "elige", "xiang-yao-al-reves-1": "al-reves", "zai-lugar-ordena-1": "ordena-fallo" };
let failed = false;
const check = (ok, text) => { if (!ok) { failed = true; console.log("FALLA:", text); } };
const browser = await chromium.launch();

async function run(width, scheme) {
  const tag = `${width}${scheme === "dark" ? "-oscuro" : ""}`;
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), scheme);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)));
  await page.goto(`http://localhost:${port}/es/lab/gramatica-niveles`, { timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForLoadState("networkidle").catch(() => {});
  const shot = (name, opts) => page.screenshot({ path: `${out}/descompon-${name}-${tag}.png`, ...opts });
  await page.getByRole("button", { name: /^Probar «Descompón»/ }).click();
  for (let i = 0; i < frases.length; i++) {
    check((await page.getByRole("button", { name: "Descompón" }).count()) === 0, `${tag} ${i + 1}: se ofrece antes de responder`);
    const title = await page.locator("h1").first().innerText();
    if (title === "Ordena la frase") {
      const bank = page.locator('[aria-label="Palabras"] button');
      const words = await bank.evaluateAll((bs) => bs.map((b) => b.getAttribute("aria-label").replace("Poner ", "")));
      const f = frases.find((x) => [...x.piezas.map((p) => p.zh)].sort().join() === [...words].sort().join());
      const order = f.id === "zai-lugar-ordena-1" ? [...f.piezas].reverse() : f.piezas;
      for (const p of order) await page.getByRole("button", { name: `Poner ${p.zh}`, exact: true }).first().click();
      await page.getByRole("button", { name: "Comprobar" }).click();
    } else await page.locator("main ul button").first().click();
    const text = (await page.locator("main").innerText()).replace(/\s/g, "");
    const es = [...byText].find(([zh]) => text.includes(zh))?.[1].id;
    if (title === "Ordena la frase") {
      // Tocar una ficha ya corregida abre su explicación.
      if (SHOTS[es] || !text.includes("Bien!")) await shot(`${text.includes("Bien!") ? "ordena" : "ordena-fallo"}-cerrado`);
      const wrong = page.locator('[aria-label="Era así"] button');
      await ((await wrong.count()) ? wrong : page.locator('[aria-label="Tu frase"] button')).nth(1).click();
    } else {
      if (SHOTS[es]) await shot(`${SHOTS[es]}-cerrado`);
      const button = page.getByRole("button", { name: "Descompón" });
      check(await button.evaluate((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }), `${tag} ${i + 1}: el botón queda tapado`);
      await button.click();
    }
    const box = page.getByRole("region", { name: "Descompón" });
    await box.waitFor();
    const pieces = await box.locator("button[aria-pressed]").evaluateAll((bs) => bs.map((b) => b.querySelector("[lang='zh-Hans']").textContent));
    const found = byText.get(pieces.join(""));
    check(!!found, `${tag} ${i + 1}: piezas ${pieces.join(" ")}`);
    for (const [k, p] of (found?.piezas ?? []).entries()) {
      await box.locator("button[aria-pressed]").nth(k).click();
      check((await box.locator("p[aria-live]").innerText()).includes(p.aqui), `${tag} ${found.id}: no explica ${p.zh}`);
    }
    check((await box.locator("li").count()) === found?.ejemplos.length, `${tag} ${found?.id}: ejemplos`);
    check(!(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${tag} ${found?.id}: desborda`);
    if (SHOTS[found?.id]) {
      await box.locator("button[aria-pressed]").nth(1).click();
      await page.waitForTimeout(200);
      await shot(SHOTS[found.id]);
      await page.evaluate(() => scrollTo(0, 0));
      await shot(`${SHOTS[found.id]}-entero`, { fullPage: true });
    }
    await page.getByRole("button", { name: /^(Siguiente|Terminar)$/ }).click();
  }
  await page.getByText("¡Práctica completada!").waitFor();
  check(errors.length === 0, `${tag}: ${errors[0]}`);
  console.log(tag, "10 frases · errores", errors.length);
  await ctx.close();
}
await Promise.all([[390, "light"], [390, "dark"], [1366, "light"]].map(([w, s]) => run(w, s).catch((e) => check(false, `${w} ${s}: ${e.message.slice(0, 300)}`))));
await browser.close();
console.log(failed ? "CON FALLOS" : "TODO BIEN");
process.exitCode = failed ? 1 : 0;
