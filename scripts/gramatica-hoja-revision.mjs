// Hoja de revisión de gramática en markdown: una tabla por punto (para Ever y la profesora).
// Uso: node scripts/gramatica-hoja-revision.mjs <salida-dir> [nivel]  → puntos-1.md, puntos-2.md… (4 puntos cada uno)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const level = process.argv[3] ?? "1";
const data = JSON.parse(readFileSync(join(root, `contenido/gramatica/hsk-${level}.json`), "utf8"));
const out = process.argv[2] ?? ".";
mkdirSync(out, { recursive: true });

const TYPE = { ordena: "Ordena", elige: "Elige", "al-reves": "Al revés", traza: "Traza", error: "Encuentra el error", transforma: "Transforma", banco: "Banco de palabras" };
const trap = (it) =>
  it.traps ? ` Sobran: ${it.traps.map((t) => `${t.piece} (${t.pinyin}): ${t.why}`).join(" / ")}` : it.trap ? ` Sobra: ${it.trap.piece} (${it.trap.pinyin}). ${it.trap.why}` : "";
/** Frase con el error a la vista: la pieza cambiada o la que sobra, tachada en la hoja. */
function wrongSentence(it) {
  const e = it.error;
  const p = [...it.pieces];
  if (e.kind === "swap") p[e.index] = `~~${e.piece}~~`;
  else p.splice(e.index, 0, `~~${e.piece}~~`);
  return p.join("") + it.end;
}
const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const bold = (arr, i) => arr.map((x, k) => (k === i ? `**${x}**` : x));

/** Banco: las tres frases con el hueco en negrita, y las palabras que sobran con su porqué. */
function bankRow(it) {
  const zh = it.sentences.map((f) => bold(f.pieces, f.gap).join("") + f.end).join(" ");
  const py = it.sentences.map((f) => bold(f.pinyin, f.gap).join(" ").replace(/ ,/g, ",")).join(" ");
  const answers = it.sentences.map((f) => f.pieces[f.gap]);
  const extra = `Banco: ${it.bank.map((b) => b.piece).join(", ")}. Sobran: ${it.bank.filter((b) => !answers.includes(b.piece)).map((b) => `${b.piece} (${b.why})`).join("; ")}`;
  return `| ${TYPE.banco} | ${cell(zh)} | ${cell(py)} | ${cell(it.es)} | ${cell(it.why)} | ${cell(extra)} |`;
}

function row(it) {
  if (it.type === "banco") return bankRow(it);
  const gap = it.type === "elige" || it.type === "traza" ? it.gap : -1;
  const zh = bold(it.pieces, gap).join("") + it.end;
  const py = bold(it.pinyin, gap).join(" ").replace(/ ,/g, ",");
  let extra = "";
  const alt = (it.answers?.length ?? 0) > 1 ? `También vale: ${it.answers.slice(1).map((a) => a.join("")).join(" / ")}.` : "";
  if (it.type === "ordena") extra = alt + trap(it);
  if (it.type === "transforma")
    extra = `${it.task}. Parte de: ${it.from.pieces.join("")}${it.from.end} (${it.from.es}). ${alt}${trap(it)}`;
  if (it.type === "error") extra = `El alumno ve: ${wrongSentence(it)} — ${it.error.why}`;
  if (it.type === "elige") extra = `Opción mala: ${it.wrong.piece} (${it.wrong.pinyin}). ${it.wrong.why}`;
  if (it.type === "al-reves") extra = `Distractores: ${it.options.filter((o) => !o.ok).map((o) => `«${o.es}» (${o.why})`).join("; ")}`;
  if (it.type === "traza") extra = `Pista: ${it.hint}`;
  return `| ${TYPE[it.type]} | ${cell(zh)} | ${cell(py)} | ${cell(it.es)} | ${cell(it.why)} | ${cell(extra)} |`;
}

const chunks = [];
for (let i = 0; i < data.points.length; i += 4) chunks.push(data.points.slice(i, i + 4));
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
