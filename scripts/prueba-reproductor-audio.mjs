// Prueba el reproductor contra un servidor ya levantado: pulsa los botones de
// audio de la portada y dice, por cada clic, si sonó el mp3 de Azure o la voz
// del navegador. Uso: node scripts/prueba-reproductor-audio.mjs [url] [ruta]
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3001";
const ruta = process.argv[3] ?? "/";
const browser = await chromium.launch();
const page = await browser.newPage();
const mp3 = [];
const supa = new Set();
page.on("request", (r) => {
  const u = r.url();
  if (u.includes(".supabase.co")) supa.add(new URL(u).hostname.slice(0, 4) + "…");
  if (u.includes("/storage/v1/object/public/audio/")) mp3.push(u.split("/").pop());
});
await page.addInitScript(() => {
  window.__voz = [];
  const original = window.speechSynthesis?.speak?.bind(window.speechSynthesis);
  if (original) window.speechSynthesis.speak = (u) => { window.__voz.push(u.text); return original(u); };
});
await page.goto(base + ruta, { waitUntil: "networkidle" });
await page.waitForTimeout(2500); // deja bajar la lista de audios

const botones = page.getByRole("button", { name: /escuchar|oír|listen/i });
const n = await botones.count();
console.log(`Botones de audio encontrados: ${n} · base(s) Supabase vista(s): ${[...supa].join(", ") || "ninguna"}`);
for (let i = 0; i < Math.min(n, 6); i++) {
  const antesMp3 = mp3.length;
  const antesVoz = await page.evaluate(() => window.__voz.length);
  await botones.nth(i).click().catch(() => {});
  await page.waitForTimeout(800);
  const nuevoMp3 = mp3.slice(antesMp3);
  const nuevaVoz = (await page.evaluate(() => window.__voz)).slice(antesVoz);
  console.log(`clic ${i + 1}: ${nuevoMp3.length ? "MP3 de Azure " + nuevoMp3.join(",") : nuevaVoz.length ? "voz del navegador «" + nuevaVoz.join(" ") + "»" : "sin sonido registrado"}`);
}
await browser.close();
