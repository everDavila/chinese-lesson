// Valida el contenido de gramática por niveles (formato de BRIEF-GRAMATICA-NIVELES.md, versión HSK 1).
// Uso: node scripts/gramatica-validar.mjs [archivo.json ...]   (por defecto contenido/gramatica/hsk-1.json)
// Sale con código 1 si hay errores. Imprime la cobertura del vocabulario HSK 1 (300 palabras, HSK 3.0).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

export const HSK1 = new Set(readJson(join(root, "contenido/hsk3-level1.json")).words.map((w) => w.hanzi));
const NUMERALS = /^[一二三四五六七八九十百千零两]+$/;
// Fuera de la lista pero de HSK 1 en la práctica: 杯 como palabra de medida (la lista trae 杯子)
// y 没 suelto (la lista trae 没有, 没事, 没关系; 没 + verbo es punto de HSK 1).
const EXTRA = new Set(["杯", "没"]);
const HAN = /^\p{Script=Han}+$/u;
const PINYIN = /^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒa-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü' ]+$/;
const FOURTH = /[àèìòùǜ]/;
const ENDS = new Set(["。", "？", "！"]);
export const TYPES = ["ordena", "elige", "al-reves", "traza"];

/** Tono de la primera sílaba (para el cambio de tono de 不). */
const firstSyllableFourth = (py) => {
  const m = py.match(/^[^aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]*[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+/);
  return m ? FOURTH.test(m[0]) : false;
};

const sameMultiset = (a, b) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

/** Devuelve { errors: string[], warnings: string[], used: Set<string>, count, byPoint } */
export function validate(data) {
  const errors = [];
  const warnings = [];
  const used = new Set();
  const ids = new Set();
  const byPoint = {};
  const err = (id, m) => errors.push(`${id}: ${m}`);
  if (!Array.isArray(data.points)) return { errors: ["falta points[]"], warnings, used, count: 0, byPoint };
  let count = 0;
  for (const point of data.points) {
    if (!point.id || !point.title) err(point.id ?? "?", "punto sin id o title");
    byPoint[point.id] = {};
    for (const it of point.items ?? []) {
      count++;
      const id = it.id ?? "?";
      if (ids.has(id)) err(id, "id repetido");
      ids.add(id);
      if (!TYPES.includes(it.type)) err(id, `tipo desconocido ${it.type}`);
      byPoint[point.id][it.type] = (byPoint[point.id][it.type] ?? 0) + 1;
      if (it.status !== "draft" && it.status !== "reviewed") err(id, "status debe ser draft o reviewed");
      for (const k of ["es", "why"]) if (typeof it[k] !== "string" || !it[k].trim()) err(id, `falta ${k}`);
      if (!ENDS.has(it.end)) err(id, `end debe ser 。？！ (es ${it.end})`);
      const { pieces, pinyin } = it;
      if (!Array.isArray(pieces) || !Array.isArray(pinyin) || pieces.length !== pinyin.length || pieces.length < 2) {
        err(id, "pieces y pinyin deben ser listas del mismo largo (mín. 2)");
        continue;
      }
      pieces.forEach((p, i) => {
        // Coma fija dentro de la frase (对不起，请…): no es ficha en Ordena ni puede ser el hueco.
        if (p === "，") {
          if (it.type === "ordena") err(id, "Ordena no lleva coma: cada ficha es una palabra");
          if (i === 0 || i === pieces.length - 1 || i === it.gap) err(id, "la coma no puede ir al inicio, al final ni en el hueco");
          if (pinyin[i] !== ",") err(id, "la coma lleva pinyin «,»");
          return;
        }
        if (!HAN.test(p)) err(id, `pieza «${p}» no es solo hanzi (sin puntuación dentro)`);
        else if (!HSK1.has(p) && !EXTRA.has(p) && !NUMERALS.test(p)) err(id, `pieza «${p}» no es palabra de HSK 1`);
        else used.add(p);
        const py = pinyin[i];
        if (typeof py !== "string" || !PINYIN.test(py)) err(id, `pinyin «${py}» de «${p}» no es válido (pinyin con tildes)`);
        if (p === "不" && i + 1 < pieces.length) {
          // Verbo + 不 + verbo (去不去): 不 átono, tono neutro. Si no, cambio de tono ante 4.º.
          const vbv = i > 0 && pieces[i - 1] === pieces[i + 1];
          const want = vbv ? "bu" : firstSyllableFourth(pinyin[i + 1]) ? "bú" : "bù";
          if (py !== want) err(id, `不 antes de «${pieces[i + 1]}» va ${want} (dice ${py})`);
        }
      });
      if (it.type === "ordena") {
        if (pieces.length < 3 || pieces.length > 6) err(id, `Ordena en HSK 1 lleva 3–6 fichas (tiene ${pieces.length})`);
        if (!Array.isArray(it.answers) || it.answers.length === 0) err(id, "falta answers");
        else {
          if (it.answers[0].join("|") !== pieces.join("|")) err(id, "answers[0] debe ser igual a pieces");
          it.answers.forEach((a, k) => {
            if (!sameMultiset(a, pieces)) err(id, `answers[${k}] no usa exactamente las fichas`);
          });
          if (new Set(it.answers.map((a) => a.join("|"))).size !== it.answers.length) err(id, "answers repetidas");
        }
        if (it.traps && it.traps.length) err(id, "HSK 1 no lleva trampas");
      }
      if (it.type === "elige" || it.type === "traza") {
        if (!Number.isInteger(it.gap) || it.gap < 0 || it.gap >= pieces.length) err(id, "gap fuera de rango");
      }
      if (it.type === "elige" && Number.isInteger(it.gap)) {
        const w = it.wrong;
        if (!w || !w.piece || !w.pinyin || !w.why) err(id, "wrong necesita piece, pinyin y why");
        else {
          if (w.piece === pieces[it.gap]) err(id, "wrong.piece es igual a la correcta");
          if (!HSK1.has(w.piece) && !EXTRA.has(w.piece) && !NUMERALS.test(w.piece)) err(id, `wrong «${w.piece}» no es palabra de HSK 1`);
          if (!PINYIN.test(w.pinyin)) err(id, `pinyin de wrong «${w.pinyin}» no es válido`);
        }
      }
      if (it.type === "traza" && Number.isInteger(it.gap)) {
        const g = pieces[it.gap] ?? "";
        if (![...g].length || [...g].length > 2) err(id, `la pieza de Traza «${g}» debe tener 1–2 caracteres`);
        for (const c of g) if (!existsSync(join(root, "public/hanzi-writer", `${c}.json`))) err(id, `sin trazos para «${c}»`);
        if (typeof it.hint !== "string" || !it.hint.trim()) err(id, "Traza necesita hint");
        else if (it.hint.includes(g)) err(id, "la pista nombra la pieza");
      }
      if (it.type === "al-reves") {
        const o = it.options;
        if (!Array.isArray(o) || o.length !== 3) err(id, "Al revés lleva 3 opciones");
        else {
          const ok = o.filter((x) => x.ok);
          if (ok.length !== 1) err(id, "Al revés: exactamente una opción correcta");
          else if (ok[0].es !== it.es) err(id, "la opción correcta debe ser igual a es");
          o.filter((x) => !x.ok).forEach((x) => {
            if (!x.es || !x.why) err(id, "cada opción equivocada necesita es y why");
          });
          if (new Set(o.map((x) => x.es)).size !== 3) err(id, "opciones repetidas");
        }
      }
    }
  }
  return { errors, warnings, used, count, byPoint };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const files = process.argv.slice(2);
  if (!files.length) files.push(join(root, "contenido/gramatica/hsk-1.json"));
  let total = 0;
  const allUsed = new Set();
  let bad = false;
  for (const f of files) {
    const r = validate(readJson(f));
    total += r.count;
    r.used.forEach((w) => allUsed.add(w));
    console.log(`\n${f}: ${r.count} ejercicios, ${r.errors.length} errores`);
    for (const [p, t] of Object.entries(r.byPoint)) console.log(`  ${p}: ${JSON.stringify(t)}`);
    r.errors.forEach((e) => console.log("  ERROR " + e));
    if (r.errors.length) bad = true;
  }
  const covered = [...HSK1].filter((w) => allUsed.has(w));
  const missing = [...HSK1].filter((w) => !allUsed.has(w));
  console.log(`\nTotal: ${total} ejercicios. Cobertura HSK 1: ${covered.length}/${HSK1.size} (${Math.round((covered.length / HSK1.size) * 100)} %)`);
  console.log(`Faltan (${missing.length}): ${missing.join(" ")}`);
  process.exit(bad ? 1 : 0);
}
