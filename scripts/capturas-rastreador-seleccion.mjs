// Rastreador HSK, tanda 2: buscador («dian») y selección de palabras con la barra «Practicar ahora»,
// en mapa y en lista, a 390 y 1366 px, en claro y oscuro. Al final abre la práctica de las
// elegidas para comprobar que llegan (solo carga la página: no responde nada).
// Uso: node scripts/capturas-rastreador-seleccion.mjs <base> [sesión]
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
const [base = "http://localhost:3000", sesion = "tests/.auth/alumno.json"] = process.argv.slice(2);
const dir = "bitacora-capturas/2026-12-26";
const host = new URL(base).hostname;
const state = JSON.parse(readFileSync(sesion, "utf8"));
state.cookies = state.cookies.map((c) => ({ ...c, domain: host, secure: base.startsWith("https") }));
const browser = await chromium.launch();
for (const ancho of [390, 1366]) {
  for (const esquema of ["light", "dark"]) {
    const movil = ancho < 600;
    const ctx = await browser.newContext({ storageState: state, viewport: { width: ancho, height: movil ? 844 : 900 }, deviceScaleFactor: movil ? 2 : 1, isMobile: movil, hasTouch: movil, colorScheme: esquema, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const nombre = (que) => `${dir}/37-rastreador-${que}-${ancho}${esquema === "dark" ? "-oscuro" : ""}.png`;
    await page.goto(`${base}/es/estudiante/progreso?nivel=1`, { waitUntil: "load", timeout: 180000 });
    await page.locator("[data-word-tile]").first().waitFor({ timeout: 120000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    // Buscar «dian»: debe quedar 点, 电话, 电脑, 电视, 电影…
    await page.locator("#tracker-search").fill("dian");
    await page.waitForURL(/q=dian/, { timeout: 15000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => { document.querySelector("#tracker-search").scrollIntoView({ block: "start" }); window.scrollBy(0, -90); });
    await page.screenshot({ path: nombre("buscar") });
    const hallados = await page.locator("[data-word-tile]").count();
    // Selección en el mapa.
    await page.locator("#tracker-search").fill("");
    await page.waitForURL((u) => !u.searchParams.has("q"), { timeout: 15000 });
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Seleccionar palabras" }).click();
    for (const i of [0, 3, 5, 9]) await page.locator("[data-word-tile]").nth(i).click();
    await page.locator("[data-word-tile]").nth(9).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: nombre("seleccion-mapa") });
    const enlace = await page.getByRole("link", { name: "Practicar ahora" }).getAttribute("href");
    // Selección en la lista.
    await page.goto(`${base}/es/estudiante/progreso?nivel=1&vista=lista`, { waitUntil: "load", timeout: 180000 });
    await page.locator("[data-word-row]").first().waitFor({ timeout: 120000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.getByRole("button", { name: "Seleccionar palabras" }).click();
    for (const i of [1, 2, 4]) await page.locator("[data-word-row]").nth(i).click();
    await page.locator("[data-word-row]").nth(4).scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: nombre("seleccion-lista") });
    if (ancho === 390 && esquema === "light") {
      await page.goto(`${base}${enlace}`, { waitUntil: "load", timeout: 180000 });
      await page.waitForTimeout(5000);
      const texto = (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 80);
      console.log(`buscar «dian»: ${hallados} palabras · practicar: ${enlace} → ${texto}`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log("listo");
