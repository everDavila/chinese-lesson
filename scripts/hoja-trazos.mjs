// Hoja de revisión para la profesora con las descripciones de trazos de «Escribir» (src/lib/stroke-way.ts).
// Una tarjeta por descripción, con hasta tres caracteres de HSK 1 a 3 que la usan y su trazo resaltado. Usa la página de hoja-profesora.html.
// Uso: node --experimental-strip-types scripts/hoja-trazos.mjs <salida.html>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { strokeWay } from "../src/lib/stroke-way.ts";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = process.argv[2];
if (!out) throw new Error("Falta el archivo de salida.");
const { titulo, revision, dudas, muestras } = read("contenido/revision/tanda-8.json");

const fail = (text) => { throw new Error(text); };
const chars = new Set([1, 2, 3].flatMap((n) => read(`contenido/hsk3-level${n}.json`).words.flatMap((w) => w.hanzi.match(/\p{Script=Han}/gu) ?? [])));
const groups = new Map();
let total = 0;
for (const char of chars) {
  const file = `public/hanzi-writer/${char}.json`;
  if (!existsSync(file)) continue;
  const { strokes, medians } = read(file);
  medians.forEach((median, i) => {
    total++;
    const way = strokeWay(median);
    if (!groups.has(way)) groups.set(way, []);
    groups.get(way).push({ char, n: i + 1, strokes, start: median[0] });
  });
}
for (const way of Object.keys(dudas)) if (!groups.has(way)) throw new Error(`Ya no hay ninguna descripción «${way}»`);

const items = [...groups].sort((a, b) => b[1].length - a[1].length).map(([way, uses]) => {
  // Los caracteres con menos trazos, sin repetir: se ve mejor cuál es el resaltado.
  const seen = new Set();
  const fixed = muestras[way]?.map((m) => uses.find((u) => u.char + u.n === m) ?? fail(`${m} ya no es «${way}»`));
  const samples = fixed ?? uses.toSorted((a, b) => a.strokes.length - b.strokes.length).filter((u) => !seen.has(u.char) && seen.add(u.char)).slice(0, 3);
  const id = `${samples[0].char}${samples[0].n}`;
  return { id, zh: way, uso: uses.length === 1 ? "1 trazo" : `${uses.length} trazos`, duda: dudas[way], samples };
});
if (new Set(items.map((i) => i.id)).size !== items.length) throw new Error("Hay un id repetido.");
const top = Math.round((items.slice(0, 10).reduce((sum, i) => sum + Number.parseInt(i.uso), 0) / total) * 100);

let html = readFileSync(new URL("./hoja-profesora.html", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const swap = (from, to) => {
  if (html.split(from).length !== 2) throw new Error(`hoja-profesora.html cambió: ${from.slice(0, 60)}`);
  html = html.replace(from, () => to);
};
const between = (start, end, to) => swap(html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start)) + end.length), to);
between('<meta name="claude:search"', '">\n', `<meta name="claude:search" content="Hoja para revisar en el celular cómo se explican en español los trazos de los caracteres chinos. Cada tarjeta trae una descripción y hasta tres caracteres con ese trazo resaltado, y se marca si se entiende, confunde o está mal. Al final arma un texto para copiar y enviar.">\n`);
between("  <p>Son para una app", "</p>\n</header>", `  <p>En una app para practicar chino, cuando alguien falla un trazo le decimos hacia dónde va. Estas frases las arma un programa y nadie que sepa bien chino las ha revisado.</p>
  <p>Mira el trazo de color, que empieza en el punto, y dinos si la frase lo describe bien. Van de la más usada a la menos usada: las diez primeras cubren el ${top} % de los trazos, así que puedes parar cuando quieras.</p>
  <p class="soft" lang="zh-Hans">请看彩色的笔画（圆点是起笔的地方），判断西班牙语的说明对不对、清楚不清楚。可以只看前十个，也可以用中文回答。</p>
</header>`);
swap("</style>", `.chars{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px}
figure{margin:0}figure svg{display:block;width:100%;border:1px solid var(--line);background:var(--bg)}
.st{fill:color-mix(in srgb,var(--ink) 24%,var(--bg))}.on{fill:var(--seal)}.go{fill:var(--ink);stroke:var(--bg);stroke-width:14}
</style>`);
swap(`  <h2 lang="zh-Hans">\${esc(x.zh)}</h2>
  <p class="soft">\${esc(x.py)}</p>
  <p class="es">\${esc(x.es)}</p>`, `  <h2>\${esc(x.zh[0].toUpperCase() + x.zh.slice(1))}</h2>
  <div class="chars">\${x.samples.map((s) => \`<figure><svg viewBox="0 0 1024 1024" role="img" aria-label="\${s.char}, trazo \${s.n}"><g transform="translate(0 900) scale(1 -1)">\${s.strokes.map((d, k) => k === s.n - 1 ? "" : \`<path class="st" d="\${d}"/>\`).join("")}<path class="on" d="\${s.strokes[s.n - 1]}"/><circle class="go" cx="\${s.start[0]}" cy="\${s.start[1]}" r="34"/></g></svg></figure>\`).join("")}</div>`);
swap("  <details id=\"d${i}\"><summary>Ver la duda que tenemos</summary><p>${esc(x.duda)}</p></details>", "  ${x.duda ? `<details id=\"d${i}\"><summary>Ver la duda que tenemos</summary><p>${esc(x.duda)}</p></details>` : \"\"}");
swap('["ok", "Natural", "自然", "--ok"], ["raro", "Suena raro", "不太自然", "--mid"]', '["ok", "Se entiende", "清楚", "--ok"], ["raro", "Confunde", "不清楚", "--mid"]');
swap('ok: "NATURAL", raro: "SUENA RARO"', 'ok: "SE ENTIENDE", raro: "CONFUNDE"');
swap("¿Cómo suena la frase ${i + 1}?", "¿Se entiende la descripción ${i + 1}?");
swap("h2{margin:8px 0 2px;font-size:27px;line-height:1.4;font-weight:500}", "h2{margin:8px 0 2px;font-size:22px;line-height:1.3;font-weight:600}");
swap("Todavía no has marcado ninguna frase.", "Todavía no has marcado ninguna descripción.");
swap("Marca al menos una frase.", "Marca al menos una descripción.");
html = html.replaceAll("__TITULO__", titulo).replaceAll("__REVISION__", revision).replace("__FRASES__", () => JSON.stringify(items).replace(/</g, "\\u003c"));
writeFileSync(out, html);
console.log(`${items.length} descripciones, ${total} trazos (las diez primeras, ${top} %) → ${out}`);
