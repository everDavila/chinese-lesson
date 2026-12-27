// Final de Elegir, Completar, Oír, Pinyin y Tonos con las palabras falladas, y la ficha que abren. 390 px, claro y oscuro.
// Usa el banco de pruebas de Xiaomo: sin cuenta, no guarda nada.
// Uso: node scripts/capturas-falladas-ficha.mjs <antes|despues> [puerto] [ejercicio]
// Con BASE=https://… se captura otro sitio (p. ej. el «antes» desde producción).
import { chromium } from "@playwright/test";
const [etapa = "x", port = "3000", only] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const browser = await chromium.launch();
const run = async ([n, id], colorScheme) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (what) => page.screenshot({ path: `${dir}/${n}-${id}-${what}${colorScheme === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await page.goto(`${process.env.BASE ?? `http://localhost:${port}`}/es/lab/xiaomo/pilot?p=${id}`, { waitUntil: "networkidle", timeout: 45_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const done = page.getByRole("heading", { name: "¡Listo!" });
  const next = page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ });
  // Siempre la primera opción (o una letra suelta): así hay falladas.
  for (let i = 0; i < 40 && !(await done.count()); i++) {
    if (id === "pinyin") {
      await page.locator("#pinyin-answer").fill("x");
      await page.getByRole("button", { name: "Comprobar" }).click();
    } else if (id === "tonos") {
      // El primer tono en cada sílaba; con una sola se corrige al tocar.
      const rows = page.locator("main fieldset");
      for (let s = 0; s < (await rows.count()); s++) await rows.nth(s).getByRole("button").first().click();
      const check = page.getByRole("button", { name: "Comprobar" });
      if (await check.count()) await check.click();
    } else await page.locator("main ul li button").first().click();
    await next.click();
    await page.waitForTimeout(60);
  }
  await done.waitFor();
  await page.waitForTimeout(300);
  await shot("final-falladas");
  const word = page.locator("main li button").first();
  if (await word.count()) {
    await word.click();
    await page.getByRole("dialog").waitFor();
    await page.waitForTimeout(300);
    await shot("ficha");
  }
  console.log(id, colorScheme, "errores:", errors.length, errors.slice(0, 1).join());
  await ctx.close();
};
for (const scheme of ["light", "dark"]) await Promise.all([[29, "elegir"], [30, "completar"], [31, "oir"], [32, "pinyin"], [33, "tonos"]].filter(([, id]) => !only || id === only).map((g) => run(g, scheme)));
await browser.close();
