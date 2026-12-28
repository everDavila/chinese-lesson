// Hoja de revisión para la profesora con las conversaciones de «Responde», para el celular. Como scripts/hoja-profesora.mjs:
// los textos salen del contenido del repo y la página no envía nada, arma un texto para copiar y pegar.
// Uso: node scripts/hoja-dialogos.mjs <salida.html> [contenido/revision/tanda-4.json]
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = process.argv[2];
if (!out) throw new Error("Falta el archivo de salida.");
const { titulo, dialogos } = read(process.argv[3] ?? "contenido/revision/tanda-4.json");
const all = new Map(read("contenido/dialogos/muestra.json").dialogues.map((d) => [d.id, d]));
const text = (l) => l.pieces.join("");

const data = dialogos.map(({ id, dudas }) => {
  const d = all.get(id);
  if (!d) throw new Error(`No encuentro ${id}`);
  const row = (at, l, kind) => ({ at, zh: text(l), py: l.pinyin.filter((p) => p && p !== ",").join(" "), es: l.es, kind });
  const turns = d.turns.map((t, n) => {
    // Primero la que va; la letra es su posición en el JSON.
    const options = t.options.map((o, k) => row(`T${n + 1}-${"ABC"[k]}`, o.line, k === t.answer ? "buena" : "falsa"));
    return { ask: row(`T${n + 1}`, t.ask, "dicen"), good: options[t.answer], bad: options.filter((_, k) => k !== t.answer) };
  });
  const rows = turns.flatMap((t) => [t.ask, t.good, ...t.bad]);
  if (rows.some((r) => !r.zh || !r.py || !r.es)) throw new Error(`${id}: hay algo incompleto`);
  return { id, level: d.level, title: text(d.turns[0].ask), who: [d.speaker, d.place?.toLowerCase()].filter(Boolean).join(", "), turns, rows, dudas: dudas.map(([at, q]) => {
    const r = rows.find((x) => x.at === at);
    if (!r) throw new Error(`${id}: no hay ${at}`);
    return [r.zh, q];
  }) };
});
if (new Set(data.map((d) => d.id)).size !== all.size) throw new Error("Falta o se repite alguna conversación.");

writeFileSync(out, readFileSync(new URL("./hoja-dialogos.html", import.meta.url), "utf8")
  .replaceAll("__TITULO__", titulo)
  .replace("__DIALOGOS__", () => JSON.stringify(data).replace(/</g, "\\u003c")));
console.log(`${data.length} conversaciones → ${out}`);
