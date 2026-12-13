// Recorre el camino de «La radio de Xiaomo» (/juegos/radio) a 360x800 con Playwright y la sesión de
// alumno de la base de desarrollo: camino, nivel 1 jugado perfecto (3 estrellas), el nivel 2 que se
// abre, un nivel 2 con un fallo (2 estrellas) y el candado de los niveles cerrados. Escribe en la
// base de desarrollo; la PRIMERA ejecución parte de cero (las marcas solo suben). Lee el tono del
// carácter que se ve, solo para jugar «perfecto» a propósito.
// Uso: node scripts/prueba-camino-radio.mjs [puerto] [carpeta-salida]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3070";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-09";
const base = `http://localhost:${port}/es`;
const browser = await chromium.launch();
const fallos = [];
const errores = [];
const ok = (cond, texto) => { console.log(`${cond ? "OK " : "FALLA"} ${texto}`); if (!cond) fallos.push(texto); };
const FORMAS = { 1: [[0, .8], [1, .8]], 2: [[0, .35], [1, .8]], 3: [[0, .42], [.4, .08], [1, .66]], 4: [[0, .9], [1, .1]] };
const TONO = { "妈": 1, "爸": 4, "奶": 3, "孩": 2, "哥": 1, "姐": 3 };
const altura = (t, x) => { const p = FORMAS[t]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * ((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };

const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark", storageState: "tests/.auth-dev/alumno.json" });
await ctx.addInitScript(() => {
  localStorage.setItem("theme", "dark");
  localStorage.setItem("renshi:alumno:estudio-silencio", "0");
  Object.defineProperty(SpeechSynthesisUtterance.prototype, "voice", { get: () => null, set() {} });
  window.speechSynthesis.getVoices = () => [{ lang: "zh-CN", name: "simulada" }];
  let actual = null;
  window.speechSynthesis.speak = (u) => { actual = u; setTimeout(() => { if (actual === u) { actual = null; u.onend?.(); } }, 700); };
  window.speechSynthesis.cancel = () => { if (actual) { const u = actual; actual = null; setTimeout(() => u.onerror?.(), 0); } };
});
const page = await ctx.newPage();
page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
page.on("pageerror", (e) => errores.push(String(e)));
const ir = async (ruta) => { await page.goto(`${base}/${ruta}`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {}); await page.waitForTimeout(1800); await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); };
const foto = (n, full = false) => page.screenshot({ path: `${out}/${n}-360.png`, fullPage: full });
const desborde = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const pad = () => page.getByRole("img", { name: /Zona de trazo/ });
const listo = () => page.getByText(/Dibuja el tono|Toca la silueta/).first().waitFor({ timeout: 8000 });
const hanzi = () => page.locator("main p[lang='zh-Hans']").first().innerText();
async function trazar(tono) {
  await pad().scrollIntoViewIfNeeded();
  const b = await pad().boundingBox();
  const pt = (x) => [b.x + 16 + x * (b.width - 32), b.y + 26 + (1 - altura(tono, x)) * (b.height - 52)];
  await page.mouse.move(...pt(0)); await page.mouse.down();
  for (let k = 1; k <= 24; k++) await page.mouse.move(...pt(k / 24), { steps: 2 });
  await page.mouse.up();
}
// Juega un nivel entero. `fallarEn`: índice del fragmento que se falla a propósito (tono lejano).
async function jugar(n, fallarEn = -1) {
  await ir(`juegos/radio/${n}`);
  await page.getByRole("button", { name: "Encender la radio" }).click();
  for (let i = 0; i < 20; i++) {
    await listo();
    const c = await hanzi();
    const real = TONO[c];
    const tono = i === fallarEn ? { 1: 4, 2: 4, 3: 1, 4: 1 }[real] : real;
    await trazar(tono);
    await page.getByText(/Capturado|Se gasta una carga|Cerca\./).first().waitFor({ timeout: 5000 });
    if (await page.getByRole("button", { name: "Reintentar" }).count()) { await page.getByRole("button", { name: "Reintentar" }).click(); await listo(); await trazar(real); await page.getByText(/Capturado|Se gasta/).first().waitFor({ timeout: 5000 }); }
    const sig = page.getByRole("button", { name: /Siguiente fragmento|Ver resultado/ });
    const et = await sig.innerText();
    await sig.click();
    if (/Ver resultado/.test(et)) break;
  }
  await page.getByRole("img", { name: /de 3 estrellas/ }).waitFor({ timeout: 8000 });
  return Number((await page.getByRole("img", { name: /de 3 estrellas/ }).getAttribute("aria-label")).split(" ")[0]);
}

// 1) El camino inicial.
await ir("juegos/radio");
ok(await page.getByRole("heading", { name: "La radio de Xiaomo" }).isVisible(), "el camino carga");
ok((await desborde()) <= 0, "camino sin desborde");
await foto("20-camino-inicio", true);
const limpio = (await page.getByRole("button", { name: /Nivel 2, .*bloqueado/ }).count()) === 1;
console.log(limpio ? "Partida limpia: primera ejecución" : "AVISO: ya hay marcas guardadas; se omiten las comprobaciones de estado inicial");
if (limpio) {
  await page.getByRole("button", { name: /Nivel 5, .*bloqueado/ }).click();
  ok(await page.getByText("una estrella en el nivel 4").isVisible(), "el candado dice qué falta");
  await foto("21-camino-candado");
}

// 2) Un nivel cerrado devuelve al camino.
if (limpio) {
  await ir("juegos/radio/5");
  ok(/\/juegos\/radio$/.test(page.url()), "entrar a un nivel cerrado vuelve al camino");
}

// 3) Nivel 1 perfecto = 3 estrellas.
await ir("juegos/radio/1");
await foto("22-nivel-intro");
await page.getByRole("button", { name: "Encender la radio" }).click();
await listo();
await foto("23-nivel-ronda");
await page.goto(`${base}/juegos/radio/1`, { waitUntil: "networkidle" }).catch(() => {});
const e1 = await jugar(1);
await foto("24-nivel-final-3-estrellas");
ok(e1 === 3, `nivel 1 perfecto da 3 estrellas (${e1})`);
await page.getByText(/Marca guardada|Nivel 2 abierto/).first().waitFor({ timeout: 8000 });
ok(true, "el final confirma que guardó la marca");

// 4) El nivel 2 se abre y un fallo deja 2 estrellas.
await ir("juegos/radio");
ok((await page.getByRole("button", { name: /Nivel 2, .*(abierto|de 3 estrellas)/ }).count()) === 1, "tras 1 estrella el nivel 2 queda abierto");
ok((await page.getByRole("button", { name: /Nivel 1, .*3 de 3 estrellas/ }).count()) === 1, "el nivel 1 muestra sus 3 estrellas");
await foto("25-camino-despues", true);
const e2 = await jugar(2, 1);
await foto("26-nivel-final-casi");
ok(e2 === 2, `un fallo en el nivel 2 da 2 estrellas (${e2})`);

// 5) Mi colección ve el avance de habilidad.
await ir("juegos/coleccion");
ok(await page.getByText("La radio: Familia").isVisible(), "Mi colección lista el sello de habilidad de La radio");
await foto("27-coleccion-habilidad");

console.log(errores.length ? `Errores de consola: ${errores.slice(0, 5).join(" | ")}` : "Sin errores de consola");
await browser.close();
if (fallos.length) { console.error(`\n${fallos.length} fallo(s)`); process.exit(1); }
