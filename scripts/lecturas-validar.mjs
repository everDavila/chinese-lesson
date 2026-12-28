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
const EXTRA = new Map([
  ["没", { level: 1, pinyin: "méi" }], // de 没有
  ["星期六", { level: 1, pinyin: "xīngqīliù" }],
  ["八百", { level: 1, pinyin: "bābǎi" }],
  ["第一", { level: 1, pinyin: "dìyī" }],
  ["找不到", { level: 1, pinyin: "zhǎobudào" }],
  ["是不是", { level: 1, pinyin: "shìbushì" }],
  ["忘事", { level: 2, pinyin: "wàngshì" }],
  ["这时", { level: 2, pinyin: "zhèshí" }],
]);
const plain = (s) => s.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g, "").normalize("NFC").toLowerCase().replace(/[^a-zü]/g, "");
const marks = (s) => s.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");

const words = new Map();
for (const level of [1, 2, 3]) {
  for (const w of read(join(root, `contenido/hsk3-level${level}.json`)).words) {
    const old = words.get(w.hanzi);
    words.set(w.hanzi, { level: old?.level ?? level, pinyin: [...(old?.pinyin ?? []), w.pinyin] });
  }
}

/** Nivel mínimo con que se puede partir un trozo en palabras de la lista; Infinity si no se puede. */
function levelOf(run) {
  const best = [0, ...Array(run.length).fill(Infinity)];
  for (let i = 1; i <= run.length; i++) {
    for (let j = 0; j < i; j++) {
      const piece = run.slice(j, i);
      const lvl = (words.get(piece) ?? EXTRA.get(piece))?.level ?? Infinity;
      best[i] = Math.min(best[i], Math.max(best[j], lvl));
    }
  }
  return best[run.length];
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
    t.lines.forEach((l, i) => {
      const at = `línea ${i + 1}`;
      if (l.pieces.length !== l.pinyin.length || l.pieces.length !== l.glosses.length) err(at, "pieces, pinyin y glosses de distinto largo");
      if (!l.es) err(at, "falta la traducción");
      l.pieces.forEach((p, k) => {
        const pinyin = l.pinyin[k];
        if (!HAN.test(p)) return (pinyin || l.glosses[k]) && err(at, `signo con pinyin o significado: ${p}`);
        chars += p.length;
        if (!l.glosses[k]) err(at, `${p} sin significado`);
        const w = words.get(p) ?? (EXTRA.has(p) && { level: EXTRA.get(p).level, pinyin: [EXTRA.get(p).pinyin] });
        if (!w) return err(at, `${p} no está en HSK 1-3`);
        if (w.level > t.level) err(at, `${p} es de HSK ${w.level}`);
        if (w.level === t.level) own.add(p);
        if (!pinyin) return err(at, `${p} sin pinyin`);
        if (w.pinyin.some((x) => marks(x) === marks(pinyin))) return;
        // Mismas letras y otro tono: cambio de tono (不 bú) o tono neutro. Se avisa para mirarlo a mano.
        if (w.pinyin.some((x) => plain(x) === plain(pinyin))) warnings.push(`${t.id} ${at}: ${p} ${pinyin}, en la lista ${w.pinyin.join(" / ")}`);
        else err(at, `${p}: pinyin ${pinyin}, en la lista ${w.pinyin.join(" / ")}`);
      });
    });
    t.questions.forEach((q, i) => {
      const at = `pregunta ${i + 1}`;
      if (q.options.length !== 3 || new Set(q.options).size !== 3) err(at, "deben ser tres opciones distintas");
      if (!q.options[q.answer]) err(at, "respuesta fuera de las opciones");
      if (!q.why || !q.lines.length || q.lines.some((n) => !t.lines[n - 1])) err(at, "falta el porqué o la línea");
      const inChinese = /\p{Script=Han}/u.test(q.question);
      if (inChinese && (!q.questionEs || q.optionsEs?.length !== q.options.length)) err(at, "pregunta en chino sin traducción");
      for (const s of [q.question, ...q.options]) {
        for (const run of s.match(/\p{Script=Han}+/gu) ?? []) if (levelOf(run) > t.level) err(at, `«${run}» pasa de HSK ${t.level}`);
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
