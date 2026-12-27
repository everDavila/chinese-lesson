// Capturas de Gramática en Practicar con la revisión de la IA, para la bitácora (390 px, claro y oscuro).
// Uso: node tests/scripts/capturas-gramatica-practicar-ia.mjs <banco|real> [puerto] [carpeta]
// - banco: sin sesión, en /lab/xiaomo/pilot. «antes» = ?p=gramatica (sin IA: «Usa la estructura»);
//   «despues» = ?p=gramatica-ia (IA simulada, no llama a DeepSeek).
// - real: con la sesión de alumno de PLAYWRIGHT_AUTH (p. ej. tests/.auth-dev/alumno.json, servidor
//   contra hanzi-dev) en /estudiante?ejercicio=gramatica: UNA frase nueva por tema llama a DeepSeek.
import { chromium } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";

const [mode = "banco", port = "3047", dir = "bitacora-capturas/captura"] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const base = `http://localhost:${port}/es`;
const data = JSON.parse(readFileSync(new URL("../../contenido/gramatica-hsk1-piloto.json", import.meta.url), "utf8"));
const prompts = data.points.flatMap((p) => p.prompts);
const browser = await chromium.launch();

/** La consigna que está en pantalla, buscada por su texto en español. */
async function currentPrompt(page) {
  for (const p of prompts) if (await page.getByText(p.es, { exact: true }).isVisible()) return p;
  throw new Error("consigna desconocida");
}

async function answer(page, text) {
  await page.getByLabel("Tu frase en chino").fill(text);
  await page.getByRole("button", { name: "Comprobar" }).click();
}

async function shot(page, name) {
  const file = `${dir}/gramatica-practicar-ia-${name}.png`;
  await page.screenshot({ path: file });
  const panel = page.getByRole("status");
  console.log(file, "·", (await panel.count()) ? (await panel.innerText()).replace(/\s+/g, " ").slice(0, 160) : "");
}

for (const theme of ["claro", "oscuro"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    colorScheme: theme === "oscuro" ? "dark" : "light",
    ...(mode === "real" && process.env.PLAYWRIGHT_AUTH ? { storageState: process.env.PLAYWRIGHT_AUTH } : {}),
  });
  await context.addInitScript((t) => localStorage.setItem("theme", t), theme === "oscuro" ? "dark" : "light");
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  if (mode === "banco") {
    // Antes: sin IA, una frase que no está en la base se queda en «Usa la estructura».
    await page.goto(`${base}/lab/xiaomo/pilot?p=gramatica`, { waitUntil: "networkidle" });
    const p = await currentPrompt(page);
    await answer(page, `${p.answers[0].replace(/。$/, "")}吧`);
    await page.getByRole("status").waitFor();
    await shot(page, `estructura-${theme}-antes`);

    // Después: la IA (simulada) revisa la frase.
    await page.goto(`${base}/lab/xiaomo/pilot?p=gramatica-ia`, { waitUntil: "networkidle" });
    await answer(page, "我很想去中国");
    await page.getByText("Revisando tu frase").waitFor();
    await shot(page, `revisando-${theme}-despues`);
    await page.getByRole("status").waitFor();
    await shot(page, `correcta-${theme}-despues`);
    await page.getByRole("button", { name: "Siguiente" }).click();
    await answer(page, "我要吃米饭");
    await page.getByRole("status").waitFor();
    await shot(page, `sin-patron-${theme}-despues`);
  } else {
    await page.goto(`${base}/estudiante?ejercicio=gramatica&n=10`, { waitUntil: "networkidle" });
    const p = await currentPrompt(page);
    // Frase nueva (la base + 吧): no está en la base ni, normalmente, en el caché.
    const text = `${p.answers[0].replace(/。$/, "")}${theme === "claro" ? "吧" : "呢"}`;
    console.log("consigna", p.id, "· frase", text);
    await answer(page, text);
    await page.getByRole("status").waitFor({ timeout: 20000 });
    await shot(page, `real-${theme}-despues`);
  }
  if (errors.length) console.log("errores de página:", errors);
  await context.close();
}
await browser.close();
