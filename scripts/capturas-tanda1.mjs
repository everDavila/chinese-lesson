// Tanda 1 de la auditoría (2026-12-10): capturas a 360×640 y cifras de antes/después.
// Usa la sesión de alumno de la base de desarrollo (npm run test:sesion:dev).
// Uso: node scripts/capturas-tanda1.mjs [puerto] [carpeta-capturas] [prefijo]
// Imprime por pantalla, para cada página: ancho de scroll (>360 = desborde),
// controles táctiles < 44 px, @font-face declaradas, peticiones, KB y alto.
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3101";
const out = process.argv[3] ?? "bitacora-capturas/tanda1";
const prefijo = process.argv[4] ?? "antes";
const base = `http://localhost:${port}`;
const paginas = [
  ["01-capitulo-arriba", "/es/aprende/pictogramas"],
  ["02-capitulo-final", "/es/aprende/pictogramas", "fin"],
  ["03-estudiar", "/es/estudiante?fuente=hsk-1&n=10&ejercicio=estudiar"],
  ["04-escribir", "/es/estudiante?fuente=hsk-1&n=10&ejercicio=escribir"],
  ["05-progreso-n7", "/es/estudiante/progreso?nivel=7"],
  ["05b-progreso-n7-palabras", "/es/estudiante/progreso?nivel=7&vista=palabras", "fin"],
  ["06-practicar", "/es/estudiante"],
  ["07-inicio", "/es"],
  ["08-perfil", "/es/estudiante/perfil"],
];
const browser = await chromium.launch();
for (const [nombre, ruta, donde] of paginas) {
  // Visita fría: contexto nuevo por página (sin caché de fuentes de la anterior).
  const ctx = await browser.newContext({
    storageState: "tests/.auth-dev/alumno.json",
    viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block",
  });
  await ctx.addInitScript(() => localStorage.setItem("theme", "light"));
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  let bytes = 0, reqs = 0;
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; reqs++; });
  const t0 = Date.now();
  await page.goto(base + ruta, { waitUntil: "load", timeout: 120_000 });
  const load = Date.now() - t0;
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const m = await page.evaluate(() => {
    let faces = 0;
    for (const s of document.styleSheets) { try { for (const r of s.cssRules) if (r instanceof CSSFontFaceRule) faces++; } catch {} }
    const chicos = [...document.querySelectorAll("a[href], button, summary, input, select, [role=button]")]
      .filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && (r.height < 44 || r.width < 44) && el.closest("main, header, nav, footer"); })
      .map((el) => `${(el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 18)}(${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)})`);
    return { scrollW: document.documentElement.scrollWidth, alto: document.documentElement.scrollHeight, faces, chicos, borrador: /BORRADOR|Pendiente de verificar/.test(document.body.innerText) };
  });
  if (donde === "fin") await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${nombre}-${prefijo}-360.png` });
  console.log(`${nombre}: load ${load} ms · ${reqs} pet · ${Math.round(bytes / 1024)} KB · scrollW ${m.scrollW} · alto ${m.alto} · @font-face ${m.faces} · notas autor ${m.borrador} · táctiles <44: ${m.chicos.length}`);
  if (m.chicos.length) console.log("   ", m.chicos.slice(0, 14).join(" · "));
  await ctx.close();
}
await browser.close();
