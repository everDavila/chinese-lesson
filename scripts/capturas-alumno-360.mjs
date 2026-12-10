// Capturas del recorrido del alumno a 360x640 (móvil pequeño), claro y oscuro.
// Uso: node scripts/capturas-alumno-360.mjs [puerto] [carpeta-salida]
// Con sesión guardada (npm run test:sesion:dev alumno → tests/.auth-dev/alumno.json; o tests/.auth/ sin --dev)
// entra solo; si no, con ALUMNO_EMAIL / ALUMNO_CLAVE; si no, captura lo público.
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
const port = process.argv[2] ?? "3040";
const sesion = [port === "3001" ? "tests/.auth-dev/alumno.json" : "tests/.auth/alumno.json"].find(existsSync);
const out = process.argv[3] ?? "bitacora-capturas/2026-12-08";
const rutas = [
  ["01-inicio", "/es"],
  ["02-aprende", "/es/aprende"],
  ["03-practicar", "/es/estudiante"],
  ["04-perfil", "/es/estudiante/perfil"],
];
const browser = await chromium.launch();
for (const esquema of ["dark", "light"]) {
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    colorScheme: esquema, reducedMotion: "reduce",
    ...(sesion ? { storageState: sesion } : {}),
  });
  await ctx.addInitScript((t) => localStorage.setItem("theme", t), esquema);
  const page = await ctx.newPage();
  if (!sesion && process.env.ALUMNO_EMAIL) {
    await page.goto(`http://localhost:${port}/es/login`, { waitUntil: "networkidle", timeout: 90_000 });
    await page.fill('input[name="email"]', process.env.ALUMNO_EMAIL);
    await page.fill('input[name="password"]', process.env.ALUMNO_CLAVE);
    await Promise.all([page.waitForURL((u) => !u.pathname.endsWith("/login"), { timeout: 60_000 }), page.keyboard.press("Enter")]);
  }
  for (const [nombre, ruta] of rutas) {
    await page.goto(`http://localhost:${port}${ruta}`, { waitUntil: "networkidle", timeout: 90_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    console.log(esquema, nombre, "->", page.url());
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.screenshot({ path: `${out}/${nombre}-${esquema}-360.png` });
  }
  await ctx.close();
}
await browser.close();
