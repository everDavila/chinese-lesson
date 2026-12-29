// Hoja de revisión para la profesora: una página HTML suelta, para el celular, con las frases de contenido/revision/*.json.
// Los textos salen del contenido del repo, no se copian a mano. La página no envía nada: arma un texto para copiar y pegar.
// Una tanda trae `frases` sueltas (hoja-profesora.html, con su número en `revision`), `textos` enteros, partes del `simulacro` o puntos de `gramatica` de HSK 3 (hoja-textos.html).
// Uso: node scripts/hoja-profesora.mjs <salida.html> [contenido/revision/tanda-1.json]
import { readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const out = process.argv[2];
if (!out) throw new Error("Falta el archivo de salida.");
const { titulo, revision = 1, frases = [], textos, simulacro, gramatica } = read(process.argv[3] ?? "contenido/revision/tanda-1.json");
const grammar = new Map(read("contenido/gramatica/hsk-1.json").points.flatMap((p) => p.items).map((i) => [i.id, i]));
const levels = Object.fromEntries([1, 2, 3].map((n) => [n, new Map(read(`contenido/gramatica/hsk-${n}.json`).points.flatMap((p) => p.items).map((i) => [i.id, i]))]));
const batches = read("contenido/borradores/frases-tandas-hsk1.json").frases;
const uses = new Map(read("contenido/borradores/frases-usos-hsk2-3.json").frases.map((f) => [f.id, f]));
const texts = new Map(read("contenido/lecturas/muestra.json").texts.map((t) => [t.id, t]));
const join = (pinyin) => pinyin.filter((p) => p && p !== ",").join(" ");

function resolve(f) {
  if (f.de === "gramatica") {
    const it = grammar.get(f.id);
    return it && { id: f.id, zh: it.pieces.join("") + it.end, py: join(it.pinyin), es: it.es, uso: "Ejercicio de gramática, HSK 1" };
  }
  // Una duda de un ejercicio de cualquier nivel. `orden`: otra forma de la frase, con sus piezas o las de la trampa; `corte`: tras qué pieza va coma.
  if (f.de === "duda") {
    const it = levels[f.nivel].get(f.id);
    if (!it) return null;
    const extra = [...(it.traps ?? []), it.trap, it.wrong].filter(Boolean);
    const pinyin = new Map([...extra.map((t) => [t.piece, t.pinyin]), ...it.pieces.map((z, k) => [z, it.pinyin[k]])]);
    const pieces = f.orden?.split(" ") ?? it.pieces;
    for (const z of pieces) if (!pinyin.has(z)) throw new Error(`${f.id}: no conozco la pieza ${z}`);
    const zh = pieces.map((z, k) => z + (f.corte === k + 1 ? "，" : "")).join("");
    return { id: `hsk${f.nivel}/${f.id}${f.orden ? "/otra" : ""}`, zh: zh + it.end, py: join(pieces.map((z) => pinyin.get(z))), es: it.es, uso: f.orden ? `Otra forma de un ejercicio, HSK ${f.nivel}` : `Ejercicio de gramática, HSK ${f.nivel}` };
  }
  if (f.de === "usos") {
    const s = uses.get(f.id);
    return s && { id: s.id, zh: s.zh, py: s.pinyin, es: s.es, uso: `${s.hanzi}: ${s.uso} · HSK ${s.nivel}` };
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

const exam = new Map(simulacro ? read("contenido/simulacro/piloto.json").items.map((i) => [i.id, i]) : []);
const KIND = { escena: "diálogos cortos y escenas", dialogo: "diálogo y pregunta", "texto-oido": "texto que se oye y pregunta", replicas: "unir cada frase con su respuesta", banco: "completar con una palabra", texto: "texto y preguntas", caracter: "escribir el carácter que falta", frase: "escribir una frase" };
/** Una parte del simulacro, con la respuesta que damos por buena a la vista: 7-L2 es la segunda oración de la pregunta 7; 7-P, la pregunta; 7-B, una opción; 21-F, la frase completa. */
function resolveExam({ id, dudas }) {
  const it = exam.get(id);
  if (!it) throw new Error(`No encuentro ${id}`);
  const good = "✓ La respuesta que damos por buena";
  const row = (at, l, kind, nota) => ({ at: String(at), zh: l.pieces.join(""), py: join(l.pinyin), es: l.es, kind, nota });
  const questions = it.questions ?? [it];
  const last = it.from + questions.length - 1;
  const rows = [];
  if (it.questions && it.lines) rows.push(...it.lines.map((l, k) => row(`${it.from}-L${k + 1}`, l, "linea")));
  if (it.questions && it.options && it.type !== "escena") rows.push(...it.options.map((o, k) => row("ABCDEF"[k], o, "opcion", questions.some((q) => q.answer === k) ? undefined : "Sobra: no debería servir en ninguna")));
  questions.forEach((q, i) => {
    const n = it.from + i;
    if (q.lines && !(it.questions && it.lines)) rows.push(...q.lines.map((l, k) => ({ ...row(`${n}-L${k + 1}`, l, "linea"), es: `${l.voice === "hombre" ? "Él" : "Ella"}: ${l.es}` })));
    if (it.type === "escena") rows.at(-1).nota = `✓ Escena: ${it.options[q.answer]}`;
    if (q.ask) rows.push(row(`${n}-A`, q.ask, "linea"));
    if (q.before) {
      const gap = q.answerText ? { pieces: [q.answerText], pinyin: [q.hint] } : it.options[q.answer];
      rows.push({ at: q.answerText ? String(n) : `${n}-F`, zh: `${n}. ${q.before.pieces.join("")}（${gap.pieces.join("")}）${q.after.pieces.join("")}`, py: join([...q.before.pinyin, ...gap.pinyin, ...q.after.pinyin]), es: q.es, kind: "linea" });
    }
    if (q.reply) rows.push(row(`${n}-R`, q.reply, "linea"));
    if (q.question) rows.push(row(`${n}-P`, q.question, "pregunta"));
    if (it.type === "replicas") rows.push(row(`${n}-R`, it.options[q.answer], "opcion", good));
    else if (q.options) rows.push(...q.options.map((o, k) => row(`${n}-${"ABC"[k]}`, o, "opcion", k === q.answer ? good : undefined)));
    if (q.model) rows.push({ ...row(`${n}-M`, q.model, "linea"), nota: `Escena: ${q.scene} Palabra: ${q.word.pieces.join("")}` });
  });
  for (const [at] of dudas) if (!rows.some((r) => r.at === at)) throw new Error(`${id}: no hay ${at}`);
  const part = it.part[0].toUpperCase() + it.part.slice(1);
  return { id, level: 3, title: last > it.from ? `Preguntas ${it.from} a ${last}` : `Pregunta ${it.from}`, es: `${part}: ${KIND[it.type]}`, rows, dudas };
}

const points = new Map(gramatica ? read("contenido/gramatica/hsk-3.json").points.map((p) => [p.id, p]) : []);
/** Un punto de gramática: sus frases, los otros órdenes que aceptamos y, aparte, las frases que damos por malas (`mal`). */
function resolvePoint({ id, dudas }) {
  const p = points.get(id);
  if (!p) throw new Error(`No encuentro el punto ${id}`);
  const row = (at, l, extra) => ({ at, zh: l.pieces.join("") + l.end, py: join(l.pinyin), es: l.es, kind: "linea", ...extra });
  const good = [];
  const bad = [];
  for (const it of p.items) {
    const at = it.id.slice(id.length + 1);
    if (it.sentences) {
      good.push(...it.sentences.map((s, k) => row(`${at}-${k + 1}`, s, { nota: `Texto corto, oración ${k + 1} de ${it.sentences.length}` })));
      continue;
    }
    if (it.from) good.push(row(`${at}-antes`, it.from, { nota: `Se pide: ${it.task}` }));
    good.push(row(at, it));
    const pinyin = new Map(it.pieces.map((z, k) => [z, it.pinyin[k]]));
    for (const [k, order] of (it.answers ?? []).slice(1).entries()) good.push(row(`${at}-${"BCDE"[k]}`, { ...it, pieces: order, pinyin: order.map((z) => pinyin.get(z)) }, { nota: "Otro orden que aceptamos" }));
    const wrong = it.type === "elige" ? { ...it.wrong, index: it.gap, kind: "swap" } : it.error;
    if (!wrong) continue;
    const swap = (list, x) => list.toSpliced(wrong.index, wrong.kind === "swap" ? 1 : 0, x);
    bad.push(row(`${at}-mal`, { ...it, pieces: swap(it.pieces, wrong.piece), pinyin: swap(it.pinyin, wrong.pinyin) }, { kind: "mal", es: wrong.kind === "swap" ? `Lleva ${wrong.piece} y debería llevar ${it.pieces[wrong.index]}` : `Sobra ${wrong.piece}` }));
  }
  const rows = [...good, ...bad];
  for (const [at] of dudas) if (!rows.some((r) => r.at === at)) throw new Error(`${id}: no hay ${at}`);
  return { id, level: 3, title: p.title, es: `${p.items.length} ejercicios`, rows, dudas };
}

// Lo propio de cada hoja de hoja-textos.html.
const PAGES = {
  textos: {
    busca: "Hoja de revisión de doce textos cortos en chino para el celular. Se abre un texto, se lee completo con pinyin y español, y se toca solo la oración que suena rara para escribir una versión mejor. Al final arma un mensaje para copiar y enviar.",
    intro: `  <p>Son lecturas para una app con la que se practica chino. Las escribió una inteligencia artificial y nadie que sepa bien chino las ha revisado.</p>
  <p>Lee cada texto completo y toca solo lo que suene raro o esté mal. Si todo está bien, dilo con el botón verde del final. Puedes hacer los que quieras.</p>
  <p class="soft" lang="zh-Hans">请读完每篇短文，点一下不自然或有错的句子。没有问题就点最后的绿色按钮。可以只看几篇。</p>
  <p class="soft">Cada texto usa solo palabras de su nivel: por eso a veces no usamos la palabra más obvia.</p>`,
    pagina: { revision: 2, unidad: "texto", terminados: "terminados", falta: "Marca al menos un texto.", preguntas: "Preguntas sobre el texto", tituloEnChino: true },
  },
  simulacro: {
    busca: "Hoja para revisar en el celular 35 preguntas de práctica del examen de chino HSK 3. Se abre cada parte, se lee con pinyin, español y la respuesta marcada, y se toca lo que suena raro o tiene más de una respuesta. Al final arma un mensaje para copiar y enviar.",
    intro: `  <p>Son preguntas de práctica para el examen HSK 3 en una app de chino. Las escribió una inteligencia artificial y nadie que sepa bien chino las ha revisado.</p>
  <p>Toca lo que suene raro o esté mal, y también una opción si crees que podría ser otra respuesta correcta. Si toda la parte está bien, dilo con el botón verde. Puedes hacer las que quieras.</p>
  <p class="soft" lang="zh-Hans">请点一下不自然或有错的句子。如果别的选项也可以是正确答案，请点那个选项。没有问题就点绿色按钮。可以只看一部分。</p>
  <p class="soft">Solo usamos palabras de HSK 1 a 3: por eso a veces no está la más obvia.</p>`,
    pagina: { revision: 3, unidad: "parte", terminados: "terminadas", falta: "Marca al menos una parte.", preguntas: "Pregunta y opciones", tituloEnChino: false },
  },
  gramatica: {
    busca: "Hoja para revisar en el celular 72 ejercicios de gramática china de HSK 3, en seis temas. Se abre un tema, se leen sus frases con pinyin y español, y se toca la que suena raro o la frase mala que en realidad es correcta. Al final arma un mensaje para copiar y enviar.",
    intro: `  <p>Son ejercicios de gramática para una app con la que se practica chino. Los escribió una inteligencia artificial y nadie que sepa bien chino los ha revisado.</p>
  <p>Toca lo que suene raro o esté mal. Al final de cada tema hay cuatro frases que ponemos como malas: toca una solo si en realidad es correcta. Si todo está bien, dilo con el botón verde. Puedes hacer los que quieras.</p>
  <p class="soft" lang="zh-Hans">请点一下不自然或有错的句子。每个语法点最后有四个“错误的句子”：如果其实是对的，请点一下。没有问题就点绿色按钮。可以只看几个语法点。</p>
  <p class="soft">Solo usamos palabras de HSK 1 a 3: por eso a veces no está la más obvia.</p>`,
    pagina: { revision: 5, unidad: "tema", terminados: "terminados", falta: "Marca al menos un tema.", preguntas: "Estas deberían estar mal 错误的句子", tituloEnChino: false },
  },
};

const page = gramatica ? PAGES.gramatica : simulacro ? PAGES.simulacro : textos && PAGES.textos;
const data = gramatica ? gramatica.map(resolvePoint) : simulacro ? simulacro.map(resolveExam) : textos ? textos.map(resolveText) : items;
if (simulacro && simulacro.length !== exam.size) throw new Error("Falta alguna parte del simulacro.");
if (new Set(data.map((i) => i.id)).size !== data.length) throw new Error("Hay algo repetido.");
const html = readFileSync(new URL(page ? "./hoja-textos.html" : "./hoja-profesora.html", import.meta.url), "utf8")
  .replaceAll("__TITULO__", titulo)
  .replaceAll("__REVISION__", revision)
  .replace("__BUSCA__", () => page?.busca)
  .replace("__INTRO__", () => page?.intro)
  .replace("__PAGINA__", () => JSON.stringify(page?.pagina))
  .replace(page ? "__TEXTOS__" : "__FRASES__", () => JSON.stringify(data).replace(/</g, "\\u003c"));
writeFileSync(out, html);
console.log(`${data.length} ${page ? `${page.pagina.unidad}s` : "frases"} → ${out}`);
for (const [i, x] of data.entries()) console.log(page ? `${i + 1}. ${x.title} · ${x.rows.length} renglones` : `${i + 1}. ${x.zh} | ${x.py} | ${x.es}`);
