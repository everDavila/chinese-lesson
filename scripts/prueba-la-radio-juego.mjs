// Juega «La radio de Xiaomo» (/lab/la-radio) a 360x640 con Playwright: ganar con trazos buenos,
// perder y la revancha, nivel 2, tocar siluetas y teclas 1-4. Lee el tono del carácter que se ve
// (solo para jugar "perfecto" a propósito). Uso: node scripts/prueba-la-radio-juego.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-09";
const browser = await chromium.launch();
const errores = [];
const fallos = [];
const ok = (cond, texto) => { console.log(`${cond ? "OK " : "FALLA"} ${texto}`); if (!cond) fallos.push(texto); };

const FORMAS = { 1: [[0, .8], [1, .8]], 2: [[0, .35], [1, .8]], 3: [[0, .42], [.4, .08], [1, .66]], 4: [[0, .9], [1, .1]] };
const TONO = { "妈": 1, "爸": 4, "奶": 3, "孩": 2, "哥": 1, "姐": 3 };
const altura = (t, x) => { const p = FORMAS[t]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * ((x - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };

async function nueva() {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: "dark" });
  await ctx.addInitScript(() => {
    localStorage.setItem("theme", "dark");
    localStorage.setItem("renshi:alumno:estudio-silencio", "0");
    // Chromium sin interfaz no trae voces: se simula una voz china que termina a los 700 ms.
    Object.defineProperty(SpeechSynthesisUtterance.prototype, "voice", { get: () => null, set() {} });
    window.speechSynthesis.getVoices = () => [{ lang: "zh-CN", name: "simulada" }];
    let actual = null;
    window.speechSynthesis.speak = (u) => { actual = u; setTimeout(() => { if (actual === u) { actual = null; u.onend?.(); } }, 700); };
    window.speechSynthesis.cancel = () => { if (actual) { const u = actual; actual = null; setTimeout(() => u.onerror?.(), 0); } };
  });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  page.on("pageerror", (e) => errores.push(String(e)));
  await page.goto(`http://localhost:${port}/es/lab/la-radio`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  return page;
}
const pad = (p) => p.getByRole("img", { name: /Zona de trazo/ });
const hanzi = (p) => p.locator("main p[lang='zh-Hans']").first().innerText();
const listo = (p) => p.getByText(/Dibuja el tono|Toca la silueta/).first().waitFor({ timeout: 8000 });
const desborde = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const foto = (p, n) => p.screenshot({ path: `${out}/${n}-360.png` });
async function trazar(p, tono) {
  await pad(p).scrollIntoViewIfNeeded();
  const b = await pad(p).boundingBox();
  const pt = (x) => [b.x + 16 + x * (b.width - 32), b.y + 26 + (1 - altura(tono, x)) * (b.height - 52)];
  await p.mouse.move(...pt(0)); await p.mouse.down();
  for (let k = 1; k <= 24; k++) await p.mouse.move(...pt(k / 24), { steps: 2 });
  await p.mouse.up();
}
const cargas = async (p) => Number((await p.getByRole("img", { name: /de 3 cargas/ }).getAttribute("aria-label")).split(" ")[0]);

// 1) Nivel 1 ganado: cada carácter destapa su palabra y termina al recuperarlos todos (6 capturas).
const PALABRA = { "妈": "妈妈", "爸": "爸爸", "奶": "奶奶", "孩": "孩子", "哥": "哥哥", "姐": "姐姐" };
let page = await nueva();
await foto(page, "16-juego-portada");
ok((await desborde(page)) === 0, "portada sin desborde");
await page.getByRole("button", { name: "Encender la radio" }).click();
// Mientras suena el audio la zona de trazo está bloqueada y lo dice.
const inicio = Date.now();
ok(await page.getByRole("status").filter({ hasText: "Escucha…" }).isVisible(), "al empezar, la zona de trazo muestra «Escucha…»");
await foto(page, "28-juego-zona-bloqueada");
await listo(page);
ok(Date.now() - inicio < 2800, `la zona se habilita al terminar el audio (${Date.now() - inicio} ms)`);
ok(!(await page.getByRole("status").filter({ hasText: "Escucha…" }).isVisible()), "la zona queda libre tras el audio");
await foto(page, "17-juego-ronda-nivel1");
const vistos = new Set();
let jugados = 0;
for (let i = 0; i < 12; i++) {
  await listo(page);
  const c = await hanzi(page);
  await trazar(page, TONO[c]);
  await page.getByText(/Capturado/).first().waitFor({ timeout: 5000 });
  jugados++;
  const nuevo = !vistos.has(c);
  vistos.add(c);
  if (i === 0) {
    ok((await page.getByText(`Se destapa «${PALABRA[c]}» en la grabación.`).count()) === 1, `capturar ${c} destapa «${PALABRA[c]}»`);
    ok((await page.locator("main").innerText()).includes(PALABRA[c]), "la grabación del encabezado muestra la palabra destapada");
    await foto(page, "18-juego-acierto");
    ok((await desborde(page)) === 0, "ronda sin desborde");
  }
  const sig = page.getByRole("button", { name: /Siguiente fragmento|Ver resultado/ });
  const etiqueta = await sig.innerText();
  await sig.click();
  if (/Ver resultado/.test(etiqueta)) break;
  // Un trazo durante «Escucha…» no cuenta: la zona está bloqueada.
  if (i === 1) {
    await trazar(page, 4);
    await page.waitForTimeout(300);
    ok((await page.getByText(/Se gasta una carga|Cerca\./).count()) === 0, "un trazo mientras suena el audio no se evalúa");
  }
}
await page.getByText("La estática se apaga y se oye una niña.").waitFor({ timeout: 5000 });
ok(jugados === 6, `con trazos buenos se recupera todo en 6 fragmentos, sin la segunda pasada (${jugados})`);
// Solo dentro del juego: el historial de versiones, más abajo, cita la misma lista.
ok((await page.locator("main").getByText("妈妈，爸爸，奶奶，孩子，哥哥，姐姐").count()) === 1, "final con la grabación entera");
ok((await page.locator("main").getByText("māma, bàba, nǎinai, háizi, gēge, jiějie").count()) === 1, "final con el pinyin de la grabación");
await foto(page, "19-juego-final-ganado");

// 2) Perder: siempre el tono contrario. Cerca da reintento gratis; lejos gasta carga.
await page.getByRole("button", { name: "Cambiar de nivel" }).click();
await page.getByRole("button", { name: "Encender la radio" }).click();
await listo(page);
const c0 = await hanzi(page);
const malo = { 1: 4, 2: 4, 3: 1, 4: 1 }[TONO[c0]]; // un tono lejano
await trazar(page, malo);
await page.getByText(/Se gasta una carga/).first().waitFor({ timeout: 5000 });
ok((await cargas(page)) === 2, "un trazo lejano gasta una carga");
await foto(page, "20-juego-fallo-comparacion");
await page.getByRole("button", { name: "Siguiente fragmento" }).click();
// Un tono vecino da el reintento gratis (sin gastar), y si se repite el error se gasta.
await listo(page);
const c1 = await hanzi(page);
const vecino = TONO[c1] === 4 ? 3 : TONO[c1] + 1;
await trazar(page, vecino);
const cerca = await page.getByText(/Cerca\./).first().isVisible().catch(() => false);
const gasto = await page.getByText(/Se gasta una carga/).first().isVisible().catch(() => false);
ok(cerca || gasto, "un tono vecino da «Cerca» (reintento gratis) o gasta carga si la forma queda lejos");
if (cerca) {
  ok((await cargas(page)) === 2, "el reintento gratis no gasta carga");
  await foto(page, "21-juego-cerca-reintento");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await listo(page);
  await trazar(page, vecino);
  await page.getByText(/Se gasta una carga/).first().waitFor({ timeout: 5000 });
  ok((await cargas(page)) === 1, "el segundo fallo gasta la carga");
  await page.getByRole("button", { name: "Siguiente fragmento" }).click();
} else {
  await page.getByRole("button", { name: /Siguiente fragmento|Ver resultado/ }).click();
}
// Hasta quedarse sin batería.
for (let n = 0; n < 12; n++) {
  if (await page.getByText("Sin batería", { exact: true }).isVisible().catch(() => false)) break;
  await listo(page).catch(() => {});
  const c = await hanzi(page).catch(() => null);
  if (!c) break;
  await trazar(page, { 1: 4, 2: 4, 3: 1, 4: 1 }[TONO[c]]);
  const sig = page.getByRole("button", { name: /Siguiente fragmento|Ver resultado/ });
  await sig.waitFor({ timeout: 5000 });
  await sig.click();
}
await page.getByText(/Te faltaron \d+ palabras? para oír el mensaje/).waitFor({ timeout: 8000 });
ok(true, "sin batería: final «Te faltaron N palabras»");
ok((await page.getByText(/▒/).count()) > 0, "la grabación entrecortada muestra ▒");
await foto(page, "22-juego-final-sin-bateria");
const botonRevancha = page.getByRole("button", { name: /Revancha/ });
const textoRevancha = await botonRevancha.innerText();
console.log('texto de revancha:', JSON.stringify(textoRevancha));
const perdido = textoRevancha.match(/«\s*(\S)\s*»/)?.[1];
await botonRevancha.click();
await listo(page);
ok((await hanzi(page)) === perdido, `la revancha abre con el fragmento perdido (${perdido})`);

// 3) Tocar una silueta y teclas 1-4 (nivel 1, partida nueva).
await page.getByRole("button", { name: "Tocar en vez de dibujar" }).click();
await foto(page, "23-juego-tocar-siluetas");
const c2 = await hanzi(page);
await page.keyboard.press(String(TONO[c2]));
await page.getByText(/Capturado/).first().waitFor({ timeout: 5000 });
ok(true, "la tecla del tono correcto captura el fragmento");
ok((await desborde(page)) === 0, "modo tocar sin desborde");

// 4) Nivel 2: el carácter está oculto hasta responder.
page = await nueva();
await page.getByRole("radio", { name: /Nivel 2/ }).click();
await foto(page, "24-juego-portada-nivel2");
await page.getByRole("button", { name: "Encender la radio" }).click();
await listo(page);
ok((await hanzi(page)) === "?", "nivel 2: el carácter está oculto");
await page.getByRole("button", { name: "Tocar en vez de dibujar" }).click();
await page.keyboard.press("1");
await page.waitForTimeout(600);
// Un tono vecino da un reintento gratis que NO revela el carácter; el segundo error (o un acierto) sí.
if ((await hanzi(page)) === "?" && (await page.getByRole("button", { name: "Reintentar" }).count())) {
  ok(true, "nivel 2: tras un «cerca» el carácter sigue oculto");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await listo(page);
  await page.keyboard.press("1");
  await page.waitForTimeout(600);
}
ok((await hanzi(page)) !== "?", "nivel 2: el carácter aparece al acertar o al perder el fragmento");
await foto(page, "25-juego-nivel2-respondido");

console.log("errores de consola:", errores.length ? errores : "ninguno");
await browser.close();
if (fallos.length) { console.log(`\n${fallos.length} fallo(s):`, fallos); process.exit(1); }
