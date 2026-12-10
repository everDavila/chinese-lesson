// Tanda 2 de la auditoría (2026-12-10): ficha de palabra del alumno a 360 px contra hanzi-dev,
// para ver las frases reescritas, su pinyin y que el audio sea el de Azure.
// Uso: node scripts/capturas-tanda2.mjs <puerto> <carpeta> <senseId:nombre> ...
import { chromium } from "@playwright/test";
const [port = "3120", out = "bitacora-capturas/tanda2", ...fichas] = process.argv.slice(2);
const browser = await chromium.launch();
for (const ficha of fichas) {
  const [id, nombre] = ficha.split(":");
  const ctx = await browser.newContext({ storageState: process.env.SESION ?? "tests/.auth-dev/alumno.json", viewport: { width: 360, height: 640 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "light"));
  const page = await ctx.newPage();
  const audios = [];
  page.on("request", (r) => { if (/\.mp3|audio/.test(r.url())) audios.push(r.url().replace(/^.*\/object\//, "")) });
  await page.goto(`http://localhost:${port}/es/estudiante/palabra/${id}`, { waitUntil: "networkidle", timeout: 180_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${nombre}.png`, fullPage: true });
  const texto = await page.locator("main").innerText();
  console.log(`\n== ${nombre}\n${texto.split("\n").filter(Boolean).slice(0, 40).join(" | ")}`);
  const boton = page.getByRole("button", { name: /escuchar|reproducir|audio|oír/i }).nth(1);
  if (await boton.count()) { await boton.click().catch(() => {}); await page.waitForTimeout(1500); }
  console.log("audio:", audios.slice(0, 4).join(" , ") || "(ninguna petición de audio)");
  await ctx.close();
}
await browser.close();
