// Valida los textos de «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): nivel y pinyin de cada palabra contra las listas
// HSK 3.0, preguntas y líneas donde está la respuesta. Uso: node scripts/lecturas-validar.mjs [archivo.json]
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(p, "utf8"));
const file = process.argv[2] ?? "contenido/lecturas/muestra.json";
const HAN = /^\p{Script=Han}+$/u;
// Palabras transparentes formadas con otras de la lista. Cada una lleva su motivo.
const EXTRA = new Map([["没", "没有 (HSK 1)"], ["星期六", "星期 + número (HSK 1)"], ["这时", "这 + 时 (HSK 1 y 2)"]]);
const plain = (s) => s.normalize("NFD").replace(/[\u0300\u0301\u0304\u030c]/g, "").normalize("NFC").toLowerCase().replace(/[^a-zü]/g, "");
const marks = (s) => s.normalize("NFC").toLowerCase().replace(/[\s'’]/g, "");

const words = new Map();
for (const level of [1, 2, 3]) {
  for (const w of read(`contenido/hsk3-level${level}.json`).words) {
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
      const lvl = words.get(piece)?.level ?? (EXTRA.has(piece) ? 1 : Infinity);
      best[i] = Math.min(best[i], Math.max(best[j], lvl));
    }
  }
  return best[run.length];
}

let errors = 0;
const err = (id, m) => { errors++; console.log(`✗ ${id}: ${m}`); };
const seen = new Set();
for (const t of read(file).texts) {
  if (seen.has(t.id)) err(t.id, "id repetido");
  seen.add(t.id);
  let chars = 0;
  const own = new Set();
  t.lines.forEach((l, i) => {
    const at = `${t.id} línea ${i + 1}`;
    if (l.pieces.length !== l.pinyin.length) err(at, "pieces y pinyin de distinto largo");
    if (!l.es) err(at, "falta la traducción");
    l.pieces.forEach((p, k) => {
      if (!HAN.test(p)) return l.pinyin[k] && err(at, `signo con pinyin: ${p}`);
      chars += p.length;
      const w = words.get(p);
      if (!w && !EXTRA.has(p)) return err(at, `${p} no está en HSK 1-3`);
      if (w && w.level > t.level) err(at, `${p} es de HSK ${w.level}`);
      if (w?.level === t.level) own.add(p);
      if (!l.pinyin[k]) return err(at, `${p} sin pinyin`);
      if (!w) return console.log(`  aviso ${at}: ${p} ${l.pinyin[k]} — ${EXTRA.get(p)}`);
      if (w.pinyin.some((x) => marks(x) === marks(l.pinyin[k]))) return;
      if (w.pinyin.some((x) => plain(x) === plain(l.pinyin[k]))) console.log(`  aviso ${at}: ${p} ${l.pinyin[k]}, en la lista ${w.pinyin.join(" / ")}`);
      else err(at, `${p}: pinyin ${l.pinyin[k]}, en la lista ${w.pinyin.join(" / ")}`);
    });
  });
  t.questions.forEach((q, i) => {
    const at = `${t.id} pregunta ${i + 1}`;
    if (q.options.length !== 3 || new Set(q.options).size !== 3) err(at, "deben ser tres opciones distintas");
    if (!q.options[q.answer]) err(at, "respuesta fuera de las opciones");
    if (!q.why || !q.lines.length || q.lines.some((n) => !t.lines[n - 1])) err(at, "falta el porqué o la línea");
    for (const s of [q.question, ...q.options]) {
      for (const run of s.match(/\p{Script=Han}+/gu) ?? []) if (levelOf(run) > t.level) err(at, `«${run}» pasa de HSK ${t.level}`);
    }
  });
  if (new Set(t.questions.map((q) => q.answer)).size < 3) err(t.id, "las respuestas correctas no están repartidas");
  console.log(`${t.id}: ${chars} caracteres, ${t.lines.length} líneas, ${t.questions.length} preguntas, ${own.size} palabras propias de HSK ${t.level}`);
}
console.log(errors ? `${errors} errores` : "Sin errores");
process.exitCode = errors ? 1 : 0;
