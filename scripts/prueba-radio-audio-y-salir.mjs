// Comprueba (1) que La radio reproduce el audio pregenerado aunque el dispositivo no tenga voz
// china y (2) el aviso y la velocidad de «Salir» de un ejercicio. Base de desarrollo.
// Uso: node scripts/prueba-radio-audio-y-salir.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3090";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-09";
const browser = await chromium.launch();
const fallos = [];
const ok = (c, t) => { console.log(`${c ? "OK " : "FALLA"} ${t}`); if (!c) fallos.push(t); };

// 1. Radio sin voz china (Chromium sin interfaz no trae voces).
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
  await ctx.addInitScript(() => localStorage.setItem("renshi:alumno:estudio-silencio", "0"));
  const page = await ctx.newPage();
  const mp3 = [];
  page.on("request", (r) => { if (r.url().includes("/storage/v1/object/public/audio/azure/")) mp3.push(r.url()); });
  await page.goto(`http://localhost:${port}/es/lab/la-radio`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const botones = page.getByRole("button", { name: /Encender la radio/ });
  await botones.first().click().catch(() => {});
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Encender la radio/ }).first().click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(4000);
  ok(mp3.length > 0, `pidió ${mp3.length} mp3 de Azure al jugar sin voz china`);
  ok(!(await page.getByText(/no tiene voz china/).count()), "no muestra «no tiene voz china»");
  await page.screenshot({ path: `${out}/30-radio-sin-voz-con-audio-360.png` });
  await ctx.close();
}

// 2. Salir de un ejercicio.
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark", storageState: "tests/.auth-dev/alumno.json" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "dark"));
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/estudiante?fuente=hsk-1&n=5&ejercicio=elegir`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  console.log("URL ejercicio:", page.url());
  // Sin responder: «Salir» es un enlace directo.
  ok((await page.getByRole("link", { name: "Salir" }).count()) === 1, "sin responder, «Salir» es un enlace directo");
  // Responder: la primera opción que haya.
  const opciones = page.locator("main button, main [role=radio]").filter({ hasNotText: /Salir|Silenciar|pinyin/i });
  console.log("opciones visibles:", await opciones.count());
  await opciones.first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Siguiente|Continuar/ }).first().click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(800);
  const boton = page.getByRole("button", { name: "Salir" });
  if (await boton.count()) {
    await boton.click();
    await page.waitForTimeout(400);
    ok(await page.getByText("¿Salir de la partida?").isVisible(), "tras responder, «Salir» pide confirmar");
    await page.screenshot({ path: `${out}/31-aviso-salir-360.png` });
    await page.getByRole("button", { name: "Seguir aquí" }).click();
    ok(page.url().includes("ejercicio=elegir"), "«Seguir aquí» se queda en el ejercicio");
    await boton.click();
    const t0 = Date.now();
    await page.getByRole("alertdialog").getByRole("button", { name: "Salir" }).click();
    const skel = await page.locator("[aria-busy]").first().waitFor({ timeout: 4000 }).then(() => Date.now() - t0).catch(() => -1);
    await page.waitForURL((u) => !u.search.includes("ejercicio"), { timeout: 30_000 });
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 30_000 });
    console.log(`esqueleto a los ${skel} ms; selector completo a los ${Date.now() - t0} ms`);
    ok(skel >= 0 && skel < 1500, "el esqueleto aparece al instante al salir");
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${out}/32-selector-tras-salir-360.png` });
  } else ok(false, "no encontré el botón «Salir» tras responder");
  await ctx.close();
}
await browser.close();
console.log(fallos.length ? `\n${fallos.length} FALLO(S)` : "\nTodo bien");
process.exit(fallos.length ? 1 : 0);
