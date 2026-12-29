// Valida los textos de «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): nivel y pinyin de cada palabra contra las listas
// HSK 3.0, su significado en la frase, las preguntas y las líneas donde está la respuesta.
// Uso: node scripts/lecturas-validar.mjs [archivo.json]. No dice si el texto suena natural: eso lo dice una persona.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const HAN = /^\p{Script=Han}+$/u;
// Piezas que no están tal cual en la lista: formadas con palabras que sí están, y se leen como una sola.
export const EXTRA = new Map([
  ["没", { level: 1, pinyin: "méi" }], // de 没有
  ["星期六", { level: 1, pinyin: "xīngqīliù" }],
  ["八百", { level: 1, pinyin: "bābǎi" }],
  ["第一", { level: 1, pinyin: "dìyī" }],
  ["找不到", { level: 1, pinyin: "zhǎobudào" }],
  ["找到", { level: 1, pinyin: "zhǎodào" }],
  ["是不是", { level: 1, pinyin: "shìbushì" }],
  ["忘事", { level: 2, pinyin: "wàngshì" }],
  ["北京", { level: 1, pinyin: "Běijīng" }], // nombre propio
  ["这时", { level: 2, pinyin: "zhèshí" }],
  ["二十", { level: 1, pinyin: "èrshí" }],
  ["七十", { level: 1, pinyin: "qīshí" }],
  ["第二", { level: 1, pinyin: "dì'èr" }],
  ["第三", { level: 1, pinyin: "dìsān" }],
  ["第四", { level: 1, pinyin: "dìsì" }],
  ["第五", { level: 1, pinyin: "dìwǔ" }],
  ["第几", { level: 1, pinyin: "dìjǐ" }],
  ["朋友们", { level: 1, pinyin: "péngyoumen" }],
  ["很多", { level: 1, pinyin: "hěnduō" }],
  ["每天", { level: 2, pinyin: "měitiān" }],
  ["不好", { level: 1, pinyin: "bùhǎo" }],
  ["还有", { level: 1, pinyin: "háiyǒu" }],
  ["吃不完", { level: 2, pinyin: "chībuwán" }],
  ["用不完", { level: 3, pinyin: "yòngbuwán" }],
  ["天黑", { level: 3, pinyin: "tiānhēi" }],
  ["数字", { level: 3, pinyin: "shùzì" }],
  ["小雨", { level: 1, pinyin: "Xiǎoyǔ" }], // nombre propio
  ["西班牙语", { level: 1, pinyin: "Xībānyáyǔ" }], // nombre propio
]);
const plain = (s) => s.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g, "").normalize("NFC").toLowerCase().replace(/[^a-zü]/g, "");
const marks = (s) => s.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");

const words = new Map();
for (const level of [1, 2, 3]) {
  for (const w of read(join(root, `contenido/hsk3-level${level}.json`)).words) {
    const old = words.get(w.hanzi);
    words.set(w.hanzi, { level: old?.level ?? level, pinyin: [...(old?.pinyin ?? []), w.pinyin, ...w.pinyin.split("/")] });
  }
}

/** Las piezas seguidas de una oración que forman `text`; vacío si no está o corta una palabra. Igual que en src/lib/reading.ts. */
function piecesOf(line, text) {
  for (let from = 0; from < line.pieces.length; from++) {
    for (let to = from; to < line.pieces.length; to++) if (line.pieces.slice(from, to + 1).join("") === text) return line.pieces.slice(from, to + 1);
  }
  return [];
}

/** Una oración en chino: cada palabra de su nivel o menor, con su pinyin y su significado ahí. También la usa dialogos-validar.mjs. */
export function checkWords(l, level, { err, warn, onWord }) {
  if (l.pieces.length !== l.pinyin.length || l.pieces.length !== l.glosses.length) err("pieces, pinyin y glosses de distinto largo");
  if (!l.es) err("falta la traducción");
  l.pieces.forEach((p, k) => {
    const pinyin = l.pinyin[k];
    if (!HAN.test(p)) return (pinyin || l.glosses[k]) && err(`signo con pinyin o significado: ${p}`);
    if (!l.glosses[k]) err(`${p} sin significado`);
    const w = words.get(p) ?? (EXTRA.has(p) && { level: EXTRA.get(p).level, pinyin: [EXTRA.get(p).pinyin] });
    if (!w) return err(`${p} no está en HSK 1-3`);
    if (w.level > level) err(`${p} es de HSK ${w.level}`);
    onWord?.(p, w.level);
    if (!pinyin) return err(`${p} sin pinyin`);
    if (w.pinyin.some((x) => marks(x) === marks(pinyin))) return;
    // Mismas letras y otro tono: cambio de tono (不 bú) o tono neutro. Se avisa para mirarlo a mano.
    if (w.pinyin.some((x) => plain(x) === plain(pinyin))) warn(`${p} ${pinyin}, en la lista ${w.pinyin.join(" / ")}`);
    else err(`${p}: pinyin ${pinyin}, en la lista ${w.pinyin.join(" / ")}`);
  });
}

/** Devuelve { errors, warnings, summary } de un archivo de textos ya leído. */
export function validate(data) {
  const errors = [];
  const warnings = [];
  const summary = [];
  const seen = new Set();
  for (const t of data.texts) {
    const err = (at, m) => errors.push(`${t.id} ${at}: ${m}`);
    if (seen.has(t.id)) err("", "id repetido");
    seen.add(t.id);
    let chars = 0;
    const own = new Set();
    const checkLine = (l, at, inText) =>
      checkWords(l, t.level, {
        err: (m) => err(at, m),
        warn: (m) => warnings.push(`${t.id} ${at}: ${m}`),
        onWord: (p, level) => {
          if (!inText) return;
          chars += p.length;
          if (level === t.level) own.add(p);
        },
      });
    t.lines.forEach((l, i) => checkLine(l, `línea ${i + 1}`, true));
    t.questions.forEach((q, i) => {
      const at = `pregunta ${i + 1}`;
      const text = (x) => (typeof x === "string" ? x : x.pieces.join(""));
      if (q.options.length !== 3 || new Set(q.options.map(text)).size !== 3) err(at, "deben ser tres opciones distintas");
      if (!q.options[q.answer]) err(at, "respuesta fuera de las opciones");
      if (!q.why || !q.evidence.length) err(at, "falta el porqué o el trozo que responde");
      for (const e of q.evidence) if (!t.lines[e.line - 1] || !piecesOf(t.lines[e.line - 1], e.text).length) err(at, `«${e.text}» no está en la línea ${e.line}, o corta una palabra`);
      // HSK 1, todo en español; HSK 2, la pregunta en chino; desde HSK 3, también las opciones.
      const chinese = (x) => typeof x !== "string";
      if (chinese(q.question) !== t.level >= 2) err(at, "la pregunta no va en el idioma de su nivel");
      if (q.options.some((o) => chinese(o) !== t.level >= 3)) err(at, "las opciones no van en el idioma de su nivel");
      for (const x of [q.question, ...q.options]) {
        if (chinese(x)) checkLine(x, at, false);
        else if (/\p{Script=Han}/u.test(x)) err(at, `«${x}» mezcla chino suelto`);
      }
    });
    if (new Set(t.questions.map((q) => q.answer)).size < 3) err("", "las respuestas correctas no están repartidas");
    summary.push(`${t.id}: ${chars} caracteres, ${t.lines.length} líneas, ${t.questions.length} preguntas, ${own.size} palabras propias de HSK ${t.level}`);
  }
  return { errors, warnings, summary };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { errors, warnings, summary } = validate(read(process.argv[2] ?? join(root, "contenido/lecturas/muestra.json")));
  for (const w of warnings) console.log(`  aviso ${w}`);
  for (const e of errors) console.log(`✗ ${e}`);
  console.log(summary.join("\n"));
  console.log(errors.length ? `${errors.length} errores` : "Sin errores");
  process.exitCode = errors.length ? 1 : 0;
}
