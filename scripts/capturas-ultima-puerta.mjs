// «La última puerta» a 390 px, claro y oscuro: una tablilla de palabra (principiante) y una de avanzado,
// subiendo y con el resultado grabado en la puerta. Sin micrófono (el permiso se rechaza): se avanza con
// la simulación del panel, que no llama a Azure.
// Uso: node scripts/capturas-ultima-puerta.mjs <antes|despues> [url base] [carpeta] [caso,caso…]
//   antes:   node scripts/capturas-ultima-puerta.mjs antes https://renshi.davila.uno
//   después: node scripts/capturas-ultima-puerta.mjs despues http://localhost:3000
import { chromium } from "@playwright/test";

const etapa = process.argv[2] ?? "despues";
const base = process.argv[3] ?? "http://localhost:3000";
const dir = process.argv[4] ?? "bitacora-capturas/2026-12-27";
const browser = await chromium.launch();

// Qué tablilla se busca en cada caso: antes no había frases ni palabras curadas (eran sílabas sueltas).
const CASES = [
  { id: "palabra", mode: "Principiante", want: (t) => (etapa === "antes" ? [...t].length === 1 : ["四月", "十月", "四十", "十块", "喝茶", "红茶", "看书"].includes(t)), sim: "Lo digo bien" },
  { id: "avanzado", mode: "Avanzado", want: (t) => (etapa === "antes" ? [...t].length === 1 : [...t].length >= 3 && /^[我他谢]/.test(t)), sim: "Solo falla el tono" },
  // Solo después: la frase más larga (5 hanzi) se raja y la puerta marca la sílaba que falló.
  { id: "frase-raja", mode: "Avanzado", after: true, want: (t) => t === "我去图书馆", sim: "Digo otra palabra" },
];

async function run(c, scheme, tries = 4) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), scheme);
  const page = await ctx.newPage();
  await page.goto(`${base}/es/lab/la-ultima-puerta`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.locator("label", { hasText: c.mode }).click();
  await page.getByRole("button", { name: /^Empezar/ }).click();
  await page.locator("details summary", { hasText: "Panel del piloto" }).click();
  const tab = page.locator(".ld-tab");
  const name = (what) => `${dir}/ultima-puerta-${c.id}-${what}-390${scheme === "dark" ? "-oscuro" : ""}-${etapa}.png`;
  for (let i = 0; i < 12; i++) {
    // Tras la sexta llave ya no sube ninguna tablilla: otra partida.
    if (!(await tab.waitFor({ timeout: 8_000 }).then(() => true, () => false))) break;
    await page.waitForTimeout(900);
    const text = (await tab.innerText()).trim();
    if (c.want(text)) {
      await page.locator(".ld-root").screenshot({ path: name("sube") });
      await page.getByRole("button", { name: c.sim }).click();
      await page.waitForTimeout(3200);
      await page.getByRole("button", { name: "Quedarme aquí" }).click().catch(() => {});
      await page.waitForTimeout(600);
      await page.locator(".ld-root").screenshot({ path: name("resultado") });
      console.log(`${c.id} ${scheme}: ${text}`);
      await ctx.close();
      return;
    }
    // Otra tablilla: se resuelve bien y se pasa a la siguiente.
    if (!(await page.getByRole("button", { name: "Lo digo bien" }).click({ timeout: 5_000 }).then(() => true, () => false))) break;
    await page.waitForTimeout(2300);
    await page.getByRole("button", { name: /^Siguiente/ }).first().click().catch(() => {});
  }
  await ctx.close();
  // El mazo es al azar: si no salió, otra partida.
  if (tries > 1) return run(c, scheme, tries - 1);
  console.log(`${c.id} ${scheme}: no salió la tablilla buscada`);
}

const only = process.argv[5]?.split(",");
for (const c of CASES.filter((x) => (etapa === "despues" || !x.after) && (!only || only.includes(x.id)))) for (const scheme of ["light", "dark"]) await run(c, scheme);
await browser.close();
