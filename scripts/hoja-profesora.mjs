// Hoja de revisión para la profesora: una página HTML suelta, para el celular, con las frases de contenido/revision/*.json.
// Los textos salen del contenido del repo, no se copian a mano. La página no envía nada: arma un texto para copiar y pegar.
// Una tanda trae `frases` sueltas (hoja-profesora.html) o `textos` enteros (hoja-textos.html).
// Uso: node scripts/hoja-profesora.mjs <salida.html> [contenido/revision/tanda-1.json]
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = process.argv[2];
if (!out) throw new Error("Falta el archivo de salida.");
const { titulo, frases = [], textos } = read(process.argv[3] ?? "contenido/revision/tanda-1.json");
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

/** Un texto entero: su título, sus oraciones y lo que va en chino en las preguntas, cada cosa con su id (L2, P1, P1-B). */
function resolveText({ id, dudas }) {
  const t = texts.get(id);
  if (!t) throw new Error(`No encuentro el texto ${id}`);
  const row = (at, l, kind) => ({ at, zh: l.pieces.join(""), py: join(l.pinyin), es: l.es, kind });
  const rows = [
    { at: "T", zh: t.title, py: "", es: t.titleEs, kind: "titulo" },
    ...t.lines.map((l, i) => row(`L${i + 1}`, l, "linea")),
    ...t.questions.flatMap((q, i) => [[`P${i + 1}`, q.question, "pregunta"], ...q.options.map((o, k) => [`P${i + 1}-${"ABC"[k]}`, o, "opcion"])].filter(([, l]) => typeof l !== "string").map((a) => row(...a))),
  ];
  for (const [at] of dudas) if (!rows.some((r) => r.at === at)) throw new Error(`${id}: no hay ${at}`);
  return { id, level: t.level, title: t.title, es: t.titleEs, rows, dudas };
}

const data = textos ? textos.map(resolveText) : items;
if (new Set(data.map((i) => i.id)).size !== data.length) throw new Error("Hay algo repetido.");
const html = readFileSync(new URL(textos ? "./hoja-textos.html" : "./hoja-profesora.html", import.meta.url), "utf8")
  .replaceAll("__TITULO__", titulo)
  .replace(textos ? "__TEXTOS__" : "__FRASES__", () => JSON.stringify(data).replace(/</g, "\\u003c"));
writeFileSync(out, html);
console.log(`${data.length} ${textos ? "textos" : "frases"} → ${out}`);
for (const [i, x] of data.entries()) console.log(textos ? `${i + 1}. ${x.title} · ${x.rows.length} renglones` : `${i + 1}. ${x.zh} | ${x.py} | ${x.es}`);
