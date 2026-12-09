// Cazador de tonos a 360x640: modo oído (voz china simulada), modo sin voz,
// captura en pleno vuelo, fallo con la curva correcta y final con la colección.
// Uso: node scripts/capturas-cazador-tonos.mjs [puerto] [carpeta]
import { chromium } from "@playwright/test";
const port = process.argv[2] ?? "3001";
const out = process.argv[3] ?? "bitacora-capturas/2026-12-08";
const browser = await chromium.launch();

async function open(withVoice, theme = "dark") {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme });
  await ctx.addInitScript(([voice, theme]) => {
    localStorage.setItem("theme", theme);
    // Chromium sin interfaz no trae voces: se simula que hay una voz china (solo para ver el modo oído).
    Object.defineProperty(SpeechSynthesisUtterance.prototype, "voice", { get: () => null, set() {} });
    window.speechSynthesis.getVoices = () => (voice ? [{ lang: "zh-CN", name: "simulada" }] : []);
    // La voz simulada termina a los 700 ms, como una real.
    let actual = null;
    window.speechSynthesis.speak = (u) => { actual = u; setTimeout(() => { if (actual === u) { actual = null; u.onend?.(); } }, 700); };
    window.speechSynthesis.cancel = () => { if (actual) { const u = actual; actual = null; setTimeout(() => u.onerror?.(), 0); } };
  }, [withVoice, theme]);
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${port}/es/lab/cazador-tonos`, { waitUntil: "networkidle", timeout: 120_000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  return page;
}
const shot = (page, n) => page.screenshot({ path: `${out}/${n}-cazador-tonos-360.png` });
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const tiles = (page) => page.getByRole("group", { name: "Tono" }).getByRole("button");

// 1) Sin voz china: el carácter se ve. Con él se juega "perfecto" a propósito: la prueba lee el
// tono de cada carácter del payload de la página (solo para verificar; el juego no lo expone).
let page = await open(false);
const tones = await page.evaluate(async () => {
  const flight = await (await fetch(location.href)).text();
  const map = {};
  for (const m of flight.matchAll(/hanzi[^a-z]+?([一-鿿])[^a-z]+?syllable[^]*?tone[^0-9]+?(\d)/g)) map[m[1]] = Number(m[2]);
  return map;
});
console.log("tonos leídos del payload:", Object.keys(tones).length);
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(500);
await shot(page, "25-sin-voz");
const hanzi = async () => page.locator("section[aria-live] [lang='zh-Hans']").first().innerText();
const answer = async (delta) => {
  const tone = tones[await hanzi()];
  await tiles(page).nth(((tone - 1 + delta) % 4 + 4) % 4).click();
};
// Un fallo a propósito (pierde un corazón), luego tres aciertos seguidos: el tercero devuelve el corazón.
await answer(1);
await page.waitForTimeout(350);
await shot(page, "23-fallo");
await page.waitForTimeout(900);
await page.getByRole("button", { name: /Siguiente tono/ }).click();
await page.waitForTimeout(300);
const hearts = () => page.getByRole("img", { name: /de 3 vidas/ }).first().getAttribute("aria-label");
console.log("tras el fallo:", await hearts());
for (let n = 1; n <= 3; n++) {
  await answer(0);
  await page.waitForTimeout(550);
  if (n === 3) {
    await shot(page, "22-captura");
    console.log("tercer acierto seguido:", await page.getByText(/\+1 corazón/).count() ? "dice +1 corazón" : "NO dice +1 corazón", "|", await hearts());
  }
  await page.waitForTimeout(1300);
}
console.log("tras tres aciertos:", await hearts());
await page.context().close();

// 2) Con voz: el sonido es el objetivo.
page = await open(true);
await shot(page, "20-inicio");
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(400);
await shot(page, "21-escucha"); // todavía suena: anillo completo y «Tienes N s después de escuchar»
await page.waitForTimeout(1100);
await shot(page, "27-corriendo"); // terminó el audio: el anillo ya se cierra
const last = await tiles(page).nth(3).boundingBox();
console.log("desborde:", await overflow(page), "| última casilla termina en y =", Math.round(last.y + last.height), "de 640");

// 3) Perder las vidas: los fallos avanzan a mano con «Siguiente tono».
for (let n = 0; n < 150; n++) {
  if (await page.getByRole("button", { name: /Nueva ronda/ }).count()) break;
  const next = page.getByRole("button", { name: /Siguiente tono|Ver resultado/ });
  if (await next.count()) await next.click().catch(() => {});
  await page.waitForTimeout(400);
}
await page.getByRole("button", { name: "Nueva ronda" }).waitFor({ timeout: 15_000 });
await shot(page, "24-final");
console.log("botón de repaso:", await page.getByRole("button", { name: /Recuperar los que se escaparon/ }).count());
console.log("desborde final:", await overflow(page));
await page.context().close();

// 4) Tema claro, para comprobar que los colores sirven en los dos temas.
page = await open(true, "light");
await page.getByRole("button", { name: "Empezar" }).click();
await page.waitForTimeout(500);
await shot(page, "26-claro");
await browser.close();
