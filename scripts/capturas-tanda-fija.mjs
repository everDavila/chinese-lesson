// «10 son 10»: el contador tras fallar la primera pregunta, el resumen con las palabras para reforzar
// y la tanda de refuerzo. 390 px en claro y oscuro, y el resumen a 1366 px. Banco sin sesión: no guarda nada.
// Uso: node scripts/capturas-tanda-fija.mjs <antes|despues> [puerto] [ejercicio,ejercicio…]
// Con BASE=https://… se captura otro sitio (p. ej. el «antes» desde producción).
import { chromium } from "@playwright/test";
const [etapa = "x", port = "3000", only] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-27";
const GAMES = ["elegir", "completar", "oir", "pinyin", "tonos", "ordenar", "sonidos", "parejas20", "tarjeta", "ficha", "gramatica"];
// Las que no tienen una respuesta por pregunta: solo se captura el final.
const ONLY_END = ["parejas20", "tarjeta", "ficha", "gramatica"];
const browser = await chromium.launch();
const run = async (id, colorScheme, width) => {
  const phone = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 768 }, deviceScaleFactor: phone ? 2 : 1, isMobile: phone, hasTouch: phone, colorScheme, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = (what, fullPage = false) => page.screenshot({ fullPage, path: `${dir}/${id}-${what}-${width}${colorScheme === "dark" ? "-oscuro" : ""}-${etapa}.png` });
  await page.goto(`${process.env.BASE ?? `http://localhost:${port}`}/es/lab/xiaomo/pilot?p=${id}`, { waitUntil: "networkidle", timeout: 45_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const next = page.getByRole("button", { name: /^(Siguiente( palabra)?|Terminar)$/ });
  const done = page.getByRole("heading", { name: /^(¡Listo!|¡Práctica completada!|\d+ de \d+)$/ });
  // Siempre la primera opción: así hay falladas.
  const answer = async () => {
    if (id === "pinyin") {
      await page.locator("#pinyin-answer").fill("x");
    } else if (id === "tonos") {
      const rows = page.locator("main fieldset");
      for (let s = 0; s < (await rows.count()); s++) await rows.nth(s).getByRole("button").first().click();
    } else if (id === "ordenar") {
      const tiles = page.getByRole("button", { name: /^Poner / });
      while (await tiles.count()) await tiles.first().click();
    } else await page.locator("main ul li button").first().click();
    const check = page.getByRole("button", { name: "Comprobar" });
    if (await check.count()) await check.click();
    await next.waitFor();
  };
  let steps = 0;
  if (ONLY_END.includes(id)) {
    // Se pulsa lo que haga avanzar, hasta el final (Emparejar prueba parejas hasta acertar).
    const step = page.getByRole("button", { name: /^(Mostrar respuesta|Bien|No sé.*|Siguiente.*|Terminar|Listo.*|Ver el resultado)$/ });
    for (; steps < 400 && !(await done.count()); steps++) {
      if (await step.count()) await step.first().click({ timeout: 1500 }).catch(() => {});
      else if (id === "parejas20") {
        const left = page.locator("main button[lang='zh-Hans']:enabled"), right = page.locator("main button[lang='es']:enabled");
        if (await left.count()) {
          if ((await left.first().getAttribute("aria-pressed")) !== "true") await left.first().click();
          await right.nth(steps % (await right.count())).click({ timeout: 1500 }).catch(() => {});
        }
      }
      await page.waitForTimeout(40);
    }
  }
  for (; steps < 40 && !(await done.count()); steps++) {
    await answer();
    if (steps === 0 && phone) await shot("primer-fallo");
    await next.click();
    await page.waitForTimeout(60);
  }
  await done.waitFor();
  await page.waitForTimeout(300);
  await shot("resumen", true);
  const reinforce = page.getByRole("button", { name: /^Reforzar \d+/ });
  if (phone && !ONLY_END.includes(id) && (await reinforce.count())) {
    await reinforce.click();
    await page.waitForTimeout(200);
    await shot("refuerzo");
    while (!(await done.count())) { await answer(); await next.click(); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    await shot("resumen-reforzado", true);
  }
  console.log(id, colorScheme, width, "preguntas:", steps, "errores:", errors.length, errors.slice(0, 1).join());
  await ctx.close();
};
const jobs = GAMES.filter((g) => !only || only.split(",").includes(g)).flatMap((g) => [[g, "light", 390], [g, "dark", 390], [g, "light", 1366]]);
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await run(...j).catch((e) => console.log("FALLÓ", ...j, e.message.split("\n")[0])); }));
await browser.close();
