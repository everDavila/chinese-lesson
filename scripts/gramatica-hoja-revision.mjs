// Hoja de revisión de gramática HSK 1 en markdown: una tabla por punto (para Ever y la profesora).
// Uso: node scripts/gramatica-hoja-revision.mjs <salida-dir>  → escribe puntos-1.md, puntos-2.md, puntos-3.md (4 puntos cada uno)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(join(root, "contenido/gramatica/hsk-1.json"), "utf8"));
const out = process.argv[2] ?? ".";
mkdirSync(out, { recursive: true });

const TYPE = { ordena: "Ordena", elige: "Elige", "al-reves": "Al revés", traza: "Traza" };
const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const bold = (arr, i) => arr.map((x, k) => (k === i ? `**${x}**` : x));

function row(it) {
  const gap = it.type === "elige" || it.type === "traza" ? it.gap : -1;
  const zh = bold(it.pieces, gap).join("") + it.end;
  const py = bold(it.pinyin, gap).join(" ").replace(/ ,/g, ",");
  let extra = "";
  if (it.type === "ordena" && it.answers.length > 1) extra = `También vale: ${it.answers.slice(1).map((a) => a.join("")).join(" / ")}`;
  if (it.type === "elige") extra = `Opción mala: ${it.wrong.piece} (${it.wrong.pinyin}). ${it.wrong.why}`;
  if (it.type === "al-reves") extra = `Distractores: ${it.options.filter((o) => !o.ok).map((o) => `«${o.es}» (${o.why})`).join("; ")}`;
  if (it.type === "traza") extra = `Pista: ${it.hint}`;
  return `| ${TYPE[it.type]} | ${cell(zh)} | ${cell(py)} | ${cell(it.es)} | ${cell(it.why)} | ${cell(extra)} |`;
}

const chunks = [data.points.slice(0, 4), data.points.slice(4, 8), data.points.slice(8, 12)];
chunks.forEach((pts, k) => {
  const md = pts
    .map((p, j) => {
      const n = k * 4 + j + 1;
      return [
        `### ${n}. ${p.title}`,
        "",
        p.explanation,
        "",
        "| Tipo | Frase | Pinyin | Español | Por qué | Opciones y pista |",
        "| --- | --- | --- | --- | --- | --- |",
        ...p.items.map(row),
      ].join("\n");
    })
    .join("\n\n");
  writeFileSync(join(out, `puntos-${k + 1}.md`), md + "\n");
});
console.log("listo");
