// Hoja de revisión para la profesora: una página HTML suelta, para el celular, con las frases de contenido/revision/*.json.
// Los textos salen del contenido del repo, no se copian a mano. La página no envía nada: arma un texto para copiar y pegar.
// Uso: node scripts/hoja-profesora.mjs <salida.html> [contenido/revision/tanda-1.json]
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = process.argv[2];
if (!out) throw new Error("Falta el archivo de salida.");
const { titulo, frases } = read(process.argv[3] ?? "contenido/revision/tanda-1.json");
const grammar = new Map(read("contenido/gramatica/hsk-1.json").points.flatMap((p) => p.items).map((i) => [i.id, i]));
const batches = read("contenido/borradores/frases-tandas-hsk1.json").frases;
const texts = new Map(read("contenido/lecturas/muestra.json").texts.map((t) => [t.id, t]));
const join = (pinyin) => pinyin.filter((p) => p && p !== ",").join(" ");

function resolve(f) {
  if (f.de === "gramatica") {
    const it = grammar.get(f.id);
    return it && { id: f.id, zh: it.pieces.join("") + it.end, py: join(it.pinyin), es: it.es, uso: "Ejercicio de gramática, HSK 1" };
  }
  if (f.de === "tandas") {
    const s = batches.find((x) => x.zh === f.zh);
    return s && { id: s.id, zh: s.zh, py: s.pinyin, es: s.es, uso: "Frase de ejemplo, HSK 1" };
  }
  const t = texts.get(f.id);
  const l = f.linea ? t?.lines[f.linea - 1] : t?.questions[f.pregunta - 1]?.question;
  return l && { id: `${f.id}-${f.linea ? `L${f.linea}` : `P${f.pregunta}`}`, zh: l.pieces.join(""), py: join(l.pinyin), es: l.es, uso: `${f.linea ? "Oración de una lectura" : "Pregunta de una lectura"}, HSK ${t.level}` };
}

const items = frases.map((f) => {
  const r = resolve(f);
  if (!r?.zh || !r.py || !r.es) throw new Error(`No encuentro completa ${f.id ?? f.zh}`);
  return { ...r, duda: f.duda };
});
if (new Set(items.map((i) => i.id)).size !== items.length) throw new Error("Hay frases repetidas.");
const html = readFileSync(new URL("./hoja-profesora.html", import.meta.url), "utf8")
  .replaceAll("__TITULO__", titulo)
  .replace("__FRASES__", () => JSON.stringify(items).replace(/</g, "\\u003c"));
writeFileSync(out, html);
console.log(`${items.length} frases → ${out}`);
for (const [i, x] of items.entries()) console.log(`${i + 1}. ${x.zh} | ${x.py} | ${x.es}`);
