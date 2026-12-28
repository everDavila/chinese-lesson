// «La última puerta»: tras un fallo la partida espera el toque y tras un acierto sigue sola (D31).
// Falla siempre hasta perder, con la simulación del panel: sin micrófono ni Azure, sin sesión ni base.
// Uso: node tests/scripts/puerta-espera.mjs [url base] [carpeta de capturas] [sufijo]
import { chromium } from "@playwright/test";

const [base = "http://localhost:3000", out, suffix = "despues"] = process.argv.slice(2);
const browser = await chromium.launch();
let failed = 0;
const check = (ok, text) => { console.log(`${ok ? "✓" : "✗"} ${text}`); if (!ok) failed++; };

async function open(scheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), scheme);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => check(false, e.message));
  await page.goto(`${base}/es/lab/la-ultima-puerta`, { timeout: 60_000 });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /^Empezar/ }).click();
  await page.locator("details summary", { hasText: "Panel del piloto" }).click();
  await page.locator(".ld-tab").waitFor();
  return page;
}
const next = (page) => page.locator(".ld-root button.ld-primary");

async function fails(scheme) {
  const page = await open(scheme);
  for (let i = 1; i <= 12; i++) {
    await page.waitForTimeout(900);
    await page.getByRole("button", { name: "Digo otra palabra" }).click();
    await page.waitForTimeout(3000);
    if (i === 1) {
      if (out) await page.locator(".ld-root").screenshot({ path: `${out}/puerta-fallo-390-${scheme === "dark" ? "oscuro" : "claro"}-${suffix}.png` });
      await page.waitForTimeout(8000);
      check(await page.getByRole("heading", { name: "Se rajó" }).isVisible(), `${scheme}: a los 11 s sigue en el fallo`);
      const box = await next(page).boundingBox();
      check(box.height >= 48, `${scheme}: el botón mide ${box.height} px`);
    }
    const label = await next(page).innerText();
    await next(page).click();
    await page.waitForTimeout(400);
    if (await page.getByRole("heading", { name: "La puerta sigue cerrada" }).count()) {
      check(label === "Siguiente", `${scheme}: al perder, el botón no promete otra tablilla (${label})`);
      break;
    }
    check(label === "Siguiente tablilla" && (await page.locator(".ld-tab").count()) === 1, `${scheme}: fallo ${i}, «${label}» trae la siguiente`);
  }
  await page.context().close();
}

async function hits() {
  const page = await open("light");
  await page.waitForTimeout(900);
  await page.getByRole("button", { name: "Lo digo bien" }).click();
  check(await page.getByText("Sigue sola en un momento.").waitFor({ timeout: 4000 }).then(() => true, () => false), "acierto: avisa que sigue sola");
  await page.waitForTimeout(3500);
  check(!(await page.getByText("Sigue sola en un momento.").count()), "acierto: siguió sola");
  await page.context().close();
}
await Promise.all([fails("light"), fails("dark"), hits()]);
await browser.close();
process.exitCode = failed ? 1 : 0;
