// «Reportar»: la bandera en el panel de resultado (acierto y fallo, Elegir; y ¿Cómo se lee?, sin
// panel común) y el diálogo «¿Qué está mal?». 390 px en claro y oscuro. Banco sin sesión: no
// guarda nada (Enviar queda desactivado y dice por qué).
// Uso: node scripts/capturas-reportar.mjs [puerto] [carpeta]
// La carpeta va en el checkout principal, no en un worktree (por defecto, la relativa de hoy).
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
const [port = "3000", dir = "bitacora-capturas/2026-12-27"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
for (const colorScheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  const shot = (what) => page.screenshot({ path: `${dir}/reportar-${what}-390${colorScheme === "dark" ? "-oscuro" : ""}.png` });
  const open = async (p) => {
    await page.goto(`http://localhost:${port}/es/lab/xiaomo/pilot?p=${p}`, { waitUntil: "networkidle", timeout: 45_000 });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  };
  const next = page.getByRole("button", { name: /^(Siguiente|Terminar)$/ });
  const flag = page.getByRole("button", { name: /^Reportar/ });
  const panel = page.getByRole("status");

  // Elegir: prueba opciones hasta tener un acierto y un fallo.
  await open("elegir");
  const seen = new Set();
  for (let i = 0; i < 12 && seen.size < 2; i++) {
    await page.locator("main ul li button").nth(i % 2).click();
    const right = /border-rating-3/.test((await panel.getAttribute("class")) ?? "");
    const kind = right ? "acierto" : "fallo";
    if (!seen.has(kind)) {
      seen.add(kind);
      await shot(`panel-${kind}`);
      if (kind === "fallo") {
        await flag.click();
        const dialog = page.getByRole("dialog", { name: "¿Qué está mal?" });
        await dialog.getByRole("radio", { name: "Mi respuesta también vale" }).check();
        await dialog.getByRole("textbox").fill("Creo que también se usa así.");
        await shot("dialogo");
        await page.keyboard.press("Escape");
      }
    }
    await next.click();
  }

  await open("sonidos");
  await page.locator("main ul li button").first().click();
  await shot("sonidos");
  await ctx.close();
}
await browser.close();
console.log(`Capturas en ${dir}`);
