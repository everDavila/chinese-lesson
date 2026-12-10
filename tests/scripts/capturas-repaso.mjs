// Capturas del repaso del alumno en móvil (banco sin sesión: /lab/xiaomo/pilot?p=tarjeta).
// Uso: node tests/scripts/capturas-repaso.mjs <antes|despues> [puerto]
// Guarda en bitacora-capturas/AAAA-MM-DD/repaso/ de la carpeta PRINCIPAL (ignorada por git),
// nunca en el worktree.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const [prefix = "despues", port = "3015"] = process.argv.slice(2);
const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
const main = path.dirname(common);
const now = new Date();
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const dir = path.join(main, "bitacora-capturas", day, "repaso");
mkdirSync(dir, { recursive: true });

const phones = [
  { name: "390", width: 390, height: 844 },
  { name: "360", width: 360, height: 740 },
];
const browser = await chromium.launch();
const report = [];
for (const locale of ["es", "en"]) {
  for (const theme of ["dark", "light"]) {
    for (const p of phones) {
      if (locale === "en" && (theme === "light" || p.name === "360")) continue;
      const ctx = await browser.newContext({
        viewport: { width: p.width, height: p.height },
        colorScheme: theme,
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
        reducedMotion: "reduce",
      });
      await ctx.addInitScript((th) => localStorage.setItem("theme", th), theme);
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 160)));
      await page.goto(`http://localhost:${port}/${locale}/lab/xiaomo/pilot?p=tarjeta`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);
      const tag = `${prefix}-${locale}-${theme}-${p.name}`;
      await page.screenshot({ path: path.join(dir, `${tag}-1-pregunta.png`) });
      await page.getByRole("button", { name: /Mostrar respuesta|Show answer/i }).click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(dir, `${tag}-2-respuesta.png`) });
      const m = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        scrollH: document.documentElement.scrollHeight,
        bar: document.querySelector("div.fixed.bottom-0")?.getBoundingClientRect().height ?? null,
      }));
      report.push({ tag, ...m, errors: errors.length });
      await ctx.close();
    }
  }
}
await browser.close();
console.table(report);
