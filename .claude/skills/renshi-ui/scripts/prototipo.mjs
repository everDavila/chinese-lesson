// Prototipos de diseño de Renshi: crea un HTML con los tokens reales y lo captura.
//   node prototipo.mjs nuevo <archivo.html> [título]
//   node prototipo.mjs ver <archivo.html | url> <carpeta> [--estados a,b] [--sesion estado.json] [--completa]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const [command, target, ...rest] = process.argv.slice(2);

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** Bloque `selector { … }` de primer nivel, tal como está en globals.css. */
function cssBlock(css, selector) {
  const start = css.search(new RegExp(`^${selector.replace(".", "\\.")}\\s*\\{`, "m"));
  if (start < 0) fail(`No encuentro el bloque ${selector} en globals.css`);
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  return fail(`El bloque ${selector} no se cierra`);
}

function create(file, title = "Prototipo") {
  if (existsSync(file)) fail(`Ya existe: ${file}`);
  const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
  const safeTitle = title.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  mkdirSync(dirname(resolve(file)), { recursive: true });
  writeFileSync(
    file,
    `<!DOCTYPE html>
<html lang="es" data-estado="inicial">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@400;600;700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&display=swap">
<style>
/* Tokens copiados de src/app/globals.css: no los edites aquí. */
${cssBlock(css, ":root")}
${cssBlock(css, ".dark")}
:root {
  --sans: Inter, "Noto Sans SC", system-ui, sans-serif;
  --display: "Source Serif 4", "Noto Serif SC", Georgia, serif;
  --hanzi: "Noto Serif SC", serif;
}
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; min-height: 100dvh; background: var(--background); color: var(--foreground); font-family: var(--sans); }
:focus-visible { outline: 3px solid var(--ring); outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
}
</style>
<script>
// Estado por hash (#fallo) y tema del dispositivo.
const root = document.documentElement;
const applyState = () => { root.dataset.estado = location.hash.slice(1) || "inicial"; };
const dark = matchMedia("(prefers-color-scheme: dark)");
const applyTheme = () => root.classList.toggle("dark", dark.matches);
addEventListener("hashchange", applyState);
dark.addEventListener("change", applyTheme);
applyState();
applyTheme();
</script>
</head>
<body>
<main></main>
</body>
</html>
`,
  );
  console.log(`Creado: ${resolve(file)}`);
}

/** Playwright del checkout; un worktree sin node_modules usa el del checkout principal. */
function loadPlaywright() {
  const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: root, encoding: "utf8" }).trim();
  for (const base of [root, dirname(common)]) {
    try {
      return createRequire(join(base, "package.json"))("@playwright/test");
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  return fail("No encuentro @playwright/test: ejecuta npm install en el checkout principal.");
}

/** Corre en la página: devuelve avisos de composición. */
function checkLayout(mobile) {
  const out = [];
  const wide = document.documentElement.scrollWidth - innerWidth;
  if (wide > 0) out.push(`desborda ${wide} px a lo ancho`);
  const label = (el) => `<${el.tagName.toLowerCase()}> «${(el.innerText || el.ariaLabel || "").trim().replace(/\s+/g, " ").slice(0, 30)}»`;
  for (const el of document.body.querySelectorAll("*")) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const clips = (axis) => style[axis] === "hidden" || style[axis] === "clip";
    // El texto solo para lectores mide 1 px y recorta a propósito.
    if (box.width > 4 && ((clips("overflowX") && el.scrollWidth > el.clientWidth + 1) || (clips("overflowY") && el.scrollHeight > el.clientHeight + 1))) out.push(`recorta su contenido: ${label(el)}`);
    if (mobile && el.matches("button, [role=button]") && (box.width < 47.5 || box.height < 47.5)) out.push(`zona táctil de ${Math.round(box.width)}×${Math.round(box.height)}: ${label(el)}`);
  }
  const failed = [...document.fonts].filter((f) => f.status === "error").map((f) => f.family);
  if (failed.length) out.push(`fuentes sin cargar: ${[...new Set(failed)].join(", ")}`);
  if (![...document.fonts].some((f) => f.status === "loaded")) out.push("no cargó ninguna fuente web: se ven las de reserva");
  return out;
}

/** Junta varias capturas en una imagen, para mirarlas lado a lado. */
async function contactSheet(browser, paths, width, out) {
  const page = await browser.newPage({ viewport: { width: Math.min(paths.length, 4) * (width + 12) + 12, height: 300 } });
  const images = paths.map((p) => `<img width="${width}" src="data:image/png;base64,${readFileSync(p).toString("base64")}">`);
  await page.setContent(`<body style="margin:12px;background:#777;display:flex;flex-wrap:wrap;align-items:start;gap:12px">${images.join("")}`);
  await page.screenshot({ path: out, fullPage: true });
  await page.close();
}

async function capture(source, folder, options) {
  if (!source || !folder || folder.startsWith("--")) fail("Uso: prototipo.mjs ver <archivo.html | url> <carpeta>");
  const value = (name) => {
    const i = options.indexOf(name);
    if (i < 0) return undefined;
    if (!options[i + 1] || options[i + 1].startsWith("--")) fail(`Falta el valor de ${name}`);
    return options[i + 1];
  };
  const isUrl = /^https?:\/\//.test(source);
  if (!isUrl && !existsSync(source)) fail(`No existe: ${source}`);
  const states = value("--estados")?.split(",") ?? [""];
  const storageState = value("--sesion");
  const fullPage = options.includes("--completa");
  const url = isUrl ? source : pathToFileURL(resolve(source)).href;
  const name = isUrl ? new URL(source).pathname.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "inicio" : basename(source, ".html");
  mkdirSync(folder, { recursive: true });

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  try {
    for (const [size, viewport] of [["movil", { width: 360, height: 640 }], ["movil-alto", { width: 390, height: 844 }], ["escritorio-chico", { width: 1024, height: 768 }], ["escritorio", { width: 1280, height: 800 }]]) {
      const mobile = size.startsWith("movil");
      // Los dos temas a la vez: es la mitad de espera sin cargar mucho el equipo.
      await Promise.all([["claro", "light"], ["oscuro", "dark"]].map(async ([theme, colorScheme]) => {
        const context = await browser.newContext({
          viewport, colorScheme, storageState,
          deviceScaleFactor: mobile ? 2 : 1,
          hasTouch: mobile,
        });
        // next-themes guarda la elección en localStorage: que no gane a este tema.
        if (isUrl) await context.addInitScript((t) => localStorage.setItem("theme", t), colorScheme);
        const shots = [];
        for (const state of states) {
          const page = await context.newPage();
          page.on("pageerror", (error) => console.log(`  ! error en la página: ${error.message}`));
          const response = await page.goto(state ? `${url}#${state}` : url, { waitUntil: "load" });
          if (response && response.status() >= 400) console.log(`  ! respondió ${response.status()}`);
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(900); // deja terminar la entrada
          const warnings = await page.evaluate(checkLayout, mobile);
          const path = join(folder, [name, state, size, theme].filter(Boolean).join("-") + ".png");
          await page.screenshot({ path, fullPage });
          shots.push(path);
          console.log([path, ...warnings.map((w) => `  ! ${w}`)].join("\n"));
          await page.close();
        }
        if (shots.length > 1) {
          const sheet = join(folder, `_hoja-${name}-${size}-${theme}.png`);
          await contactSheet(browser, shots, mobile ? 360 : 640, sheet);
          console.log(sheet);
        }
        await context.close();
      }));
    }
  } finally {
    await browser.close();
  }
}

if (command === "nuevo" && target) create(target, rest[0]);
else if (command === "ver") await capture(target, rest[0], rest.slice(1));
else fail("Uso: prototipo.mjs nuevo <archivo.html> [título] | ver <archivo.html | url> <carpeta> [--estados a,b] [--sesion estado.json] [--completa]");
