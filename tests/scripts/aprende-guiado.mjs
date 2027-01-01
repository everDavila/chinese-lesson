// Recorre la sesión guiada de /lab/aprende-guiado de punta a punta (responde lo que sea) y captura cada paso.
// Marca palabras como vistas: úsalo contra la base de desarrollo. Uso: node tests/scripts/aprende-guiado.mjs http://localhost:<puerto> <carpeta> tests/.auth-dev/alumno.json hsk-3
import { createRequire } from "node:module";
const { chromium } = createRequire(process.cwd() + "/package.json")("@playwright/test");
const [,, base, out, auth, fuente] = process.argv;
const b = await chromium.launch();
const ctx = await b.newContext({ storageState: auth, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.goto(`${base}/lab/aprende-guiado?fuente=${fuente}`, { waitUntil: "networkidle" });
await p.getByRole("button", { name: /Empezar con/ }).click();
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/r1-descubrir.png` });
for (let i = 0; i < 12; i++) {
  const btn = p.getByRole("button", { name: /Siguiente palabra|Terminar/ });
  if (!(await btn.count())) break;
  await btn.click(); await p.waitForTimeout(400);
}
await p.getByText(/Paso 2 de 3/).waitFor({ timeout: 15000 });
await p.screenshot({ path: `${out}/r2-intro-comprender.png` });
await p.getByRole("button", { name: "Seguir" }).click();
await p.waitForTimeout(1200);
await p.screenshot({ path: `${out}/r3-completar.png` });
const names = async () => (await p.locator("main button:visible").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim());
// Responde lo que sea: elige la primera opción libre y sigue. Basta para ver que la sesión avanza.
async function playUntil(re, label) {
  for (let i = 0; i < 80; i++) {
    if (await p.getByText(re).count()) return true;
    const next = p.locator("button:visible", { hasText: /^\s*(Siguiente|Continuar|Comprobar|Seguir|Ver resultado|Terminar)/ });
    if (await next.count()) { await next.first().click().catch(() => {}); await p.waitForTimeout(500); continue; }
    const opts = p.locator("main button:visible:not([disabled])");
    const n = await opts.count();
    let clicked = false;
    for (let k = n - 1; k >= 0 && !clicked; k--) {
      const t = ((await opts.nth(k).innerText().catch(() => "")) || "").trim();
      if (/Salir|Pinyin|Auto|Escuchar|^$/.test(t)) continue;
      await opts.nth(k).click().catch(() => {}); clicked = true;
    }
    await p.waitForTimeout(450);
  }
  console.log("no llegó a", label, await names());
  return false;
}
await playUntil(/Paso 3 de 3/, "Aplicar");
await p.screenshot({ path: `${out}/r4-intro-aplicar.png` });
await p.getByRole("button", { name: "Seguir" }).click();
await p.waitForTimeout(1200);
await p.screenshot({ path: `${out}/r5-emparejar.png` });
// Emparejar: prueba cada hanzi con cada significado hasta que no queden.
for (let round = 0; round < 40; round++) {
  if (await p.getByText(/Aprendiste|Escucha|escucha/).count() && !(await p.locator("main button:visible", { hasText: /[\u4e00-\u9fff]/ }).count())) break;
  const left = p.locator("main button:visible:not([disabled])", { hasText: /[\u4e00-\u9fff]/ });
  const right = p.locator("main button:visible:not([disabled])", { hasNotText: /[\u4e00-\u9fff]|Salir|Auto/ });
  const L = await left.count(), R = await right.count();
  if (!L || !R) { const nx = p.locator("button:visible", { hasText: /^\s*(Siguiente|Continuar|Seguir)/ }); if (await nx.count()) { await nx.first().click(); await p.waitForTimeout(600); continue; } break; }
  for (let r = 0; r < R; r++) { await left.first().click().catch(() => {}); await right.nth(r).click().catch(() => {}); await p.waitForTimeout(350); }
}
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/r6-despues-emparejar.png` });
await playUntil(/Aprendiste/, "Cierre");
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/r7-cierre.png`, fullPage: true });
await b.close();
