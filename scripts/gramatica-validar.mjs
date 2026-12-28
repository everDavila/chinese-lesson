// Valida el contenido de gramática por niveles (formato de BRIEF-GRAMATICA-NIVELES.md, HSK 1, 2 y 3).
// Uso: node scripts/gramatica-validar.mjs [archivo.json ...]   (por defecto contenido/gramatica/hsk-1.json)
// El nivel sale de metadata.level. Sale con código 1 si hay errores. Imprime la cobertura del vocabulario
// propio del nivel (HSK 1: 300 palabras; HSK 2: las 200 nuevas; HSK 3: las 500 nuevas), HSK 3.0.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));

export const HSK1 = new Set(readJson(join(root, "contenido/hsk3-level1.json")).words.map((w) => w.hanzi));
export const HSK2 = new Set(readJson(join(root, "contenido/hsk3-level2.json")).words.map((w) => w.hanzi));
/** Palabras propias de cada nivel (la cobertura se mide sobre estas). */
export const HSK3 = new Set(readJson(join(root, "contenido/hsk3-level3.json")).words.map((w) => w.hanzi));
export const LEVEL_WORDS = { 1: HSK1, 2: HSK2, 3: HSK3 };
const NUMERALS = /^[一二三四五六七八九十百千零两]+$/;
// Fuera de la lista pero de HSK 1 en la práctica: 杯 como palabra de medida (la lista trae 杯子)
// y 没 suelto (la lista trae 没有, 没事, 没关系; 没 + verbo es punto de HSK 1).
const EXTRA = new Set(["杯", "没"]);
const HAN = /^\p{Script=Han}+$/u;
const PINYIN = /^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒa-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü' ]+$/;
const FOURTH = /[àèìòùǜ]/;
const ENDS = new Set(["。", "？", "！"]);
export const TYPES = ["ordena", "elige", "al-reves", "traza"];
/** Tipos que se suman desde HSK 2 (BRIEF-GRAMATICA-NIVELES.md, «La escalera»). */
export const TYPES_HSK2 = [...TYPES, "error", "transforma"];
/** HSK 3 suma Banco de palabras: tres frases seguidas con un hueco cada una y cinco palabras; sobran dos. */
export const TYPES_HSK3 = [...TYPES_HSK2, "banco"];
/** Fichas de Ordena (y de Transforma) por nivel, sin contar la trampa. */
const TILES = { 1: [3, 6], 2: [4, 7], 3: [5, 8] };

/** Tono de la primera sílaba (para el cambio de tono de 不). */
const firstSyllableFourth = (py) => {
  const m = py.match(/^[^aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]*[aeiouüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+/);
  return m ? FOURTH.test(m[0]) : false;
};

/** Lo que va tras verbo + 得/不 en el complemento potencial (听不懂, 看不见, 回不来): ahí 不 es átono. */
const POTENTIAL = new Set(["懂", "见", "完", "了", "到", "动", "开", "起", "下", "上", "来", "去", "出", "进", "回", "过", "住", "好", "清楚", "起来", "下来", "上来", "上去", "下去", "出来", "出去", "进来", "进去", "回来", "回去", "过来", "过去", "着"]);
/** Antes de 不 en el complemento potencial no va un adverbio ni el sujeto: va el verbo. */
const NOT_VERB = new Set(["也", "都", "还", "就", "又", "再", "很", "我", "你", "他", "她", "它", "我们", "你们", "他们", "可", "最", "更", "并", "真", "太"]);
/** El pinyin que pide 不 según lo que la rodea: átono en V不V y en el complemento potencial; bú ante 4.º tono. */
export function buPinyin(prev, next, nextPinyin) {
  if (prev !== undefined && prev === next) return ["bu"];
  const potential = prev !== undefined && POTENTIAL.has(next) && !NOT_VERB.has(prev);
  const toned = firstSyllableFourth(nextPinyin) ? "bú" : "bù";
  return potential ? ["bu", toned] : [toned];
}

const sameMultiset = (a, b) => a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");

/**
 * Banco de palabras: `sentences` son 3 frases seguidas (un texto corto), cada una con `pieces`, `pinyin`,
 * `end`, `es` y `gap` (la pieza que falta). `bank` son 5 palabras {piece, pinyin}: las 3 de los huecos y 2
 * que sobran, que llevan `why`. `es` del ejercicio es el texto entero en español.
 */
function checkBank(it, id, err, known, levelName, used) {
  const { sentences, bank } = it;
  if (!Array.isArray(sentences) || sentences.length !== 3) return err(id, "Banco lleva 3 frases en sentences");
  if (!Array.isArray(bank) || bank.length !== 5) return err(id, "Banco lleva 5 palabras en bank");
  const answers = [];
  sentences.forEach((f, k) => {
    const at = `sentences[${k}]`;
    if (!f || !Array.isArray(f.pieces) || !Array.isArray(f.pinyin) || f.pieces.length !== f.pinyin.length || f.pieces.length < 2) return err(id, `${at}: pieces y pinyin del mismo largo (mín. 2)`);
    if (!ENDS.has(f.end)) err(id, `${at}: end debe ser 。？！`);
    if (typeof f.es !== "string" || !f.es.trim()) err(id, `${at}: falta es`);
    if (!Number.isInteger(f.gap) || f.gap < 0 || f.gap >= f.pieces.length || f.pieces[f.gap] === "，") err(id, `${at}: gap fuera de rango`);
    else answers.push(f.pieces[f.gap]);
    f.pieces.forEach((p, i) => {
      if (p === "，") return f.pinyin[i] !== "," && err(id, `${at}: la coma lleva pinyin «,»`);
      if (!HAN.test(p)) err(id, `${at}: pieza «${p}» no es solo hanzi`);
      else if (!known(p)) err(id, `${at}: pieza «${p}» no es palabra de HSK ${levelName}`);
      else used.add(p);
      if (!PINYIN.test(f.pinyin[i] ?? "")) err(id, `${at}: pinyin «${f.pinyin[i]}» no es válido`);
      if (p === "不" && i + 1 < f.pieces.length && f.pieces[i + 1] !== "，") {
        const want = buPinyin(f.pieces[i - 1], f.pieces[i + 1], f.pinyin[i + 1]);
        if (!want.includes(f.pinyin[i])) err(id, `${at}: 不 antes de «${f.pieces[i + 1]}» va ${want.join(" o ")}`);
      }
    });
  });
  const pieces = bank.map((b) => b?.piece);
  if (new Set(pieces).size !== 5) err(id, "Banco: palabras repetidas en bank");
  if (new Set(answers).size !== answers.length) err(id, "Banco: dos huecos con la misma palabra");
  for (const a of answers) if (!pieces.includes(a)) err(id, `Banco: la respuesta «${a}» no está en bank`);
  bank.forEach((b, k) => {
    if (!b?.piece || !b.pinyin || !HAN.test(b.piece) || !known(b.piece)) return err(id, `bank[${k}] necesita piece (palabra de HSK ${levelName}) y pinyin`);
    if (!PINYIN.test(b.pinyin)) err(id, `bank[${k}]: pinyin «${b.pinyin}» no es válido`);
    if (!answers.includes(b.piece) && (typeof b.why !== "string" || !b.why.trim())) err(id, `bank[${k}] «${b.piece}» sobra y necesita why`);
  });
}

/** Devuelve { errors: string[], warnings: string[], used: Set<string>, count, byPoint } */
export function validate(data) {
  const level = data.metadata?.level ?? 1;
  const types = level >= 3 ? TYPES_HSK3 : level >= 2 ? TYPES_HSK2 : TYPES;
  const [minTiles, maxTiles] = TILES[level] ?? TILES[2];
  // Vale el vocabulario de este nivel y de los anteriores.
  const known = (w) => HSK1.has(w) || EXTRA.has(w) || NUMERALS.test(w) || (level >= 2 && HSK2.has(w)) || (level >= 3 && HSK3.has(w));
  const levelName = level === 1 ? "1" : `1–${level}`;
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
      if (!types.includes(it.type)) err(id, `tipo ${it.type} no vale en HSK ${level}`);
      byPoint[point.id][it.type] = (byPoint[point.id][it.type] ?? 0) + 1;
      if (it.status !== "draft" && it.status !== "reviewed") err(id, "status debe ser draft o reviewed");
      for (const k of ["es", "why"]) if (typeof it[k] !== "string" || !it[k].trim()) err(id, `falta ${k}`);
      if (it.type === "banco") {
        checkBank(it, id, err, known, levelName, used);
        continue;
      }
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
        else if (!known(p)) err(id, `pieza «${p}» no es palabra de HSK ${levelName}`);
        else used.add(p);
        const py = pinyin[i];
        if (typeof py !== "string" || !PINYIN.test(py)) err(id, `pinyin «${py}» de «${p}» no es válido (pinyin con tildes)`);
        if (p === "不" && i + 1 < pieces.length) {
          // Verbo + 不 + verbo (去不去) y complemento potencial (听不懂): 不 átono. Si no, cambio de tono ante 4.º.
          const want = buPinyin(pieces[i - 1], pieces[i + 1], pinyin[i + 1]);
          if (!want.includes(py)) err(id, `不 antes de «${pieces[i + 1]}» va ${want.join(" o ")} (dice ${py})`);
        }
      });
      // Una pieza de fuera (trampa, pieza equivocada) debe ser palabra del nivel y llevar pinyin y porqué.
      const outside = (o, what) => {
        if (!o || !o.piece || !o.pinyin || !o.why) return err(id, `${what} necesita piece, pinyin y why`);
        if (!HAN.test(o.piece) || !known(o.piece)) err(id, `${what} «${o.piece}» no es palabra de HSK ${levelName}`);
        if (!PINYIN.test(o.pinyin)) err(id, `pinyin de ${what} «${o.pinyin}» no es válido`);
      };
      const checkAnswers = (answers) => {
        if (!Array.isArray(answers) || answers.length === 0) return err(id, "falta answers");
        if (answers[0].join("|") !== pieces.join("|")) err(id, "answers[0] debe ser igual a pieces");
        answers.forEach((a, k) => {
          if (!sameMultiset(a, pieces)) err(id, `answers[${k}] no usa exactamente las fichas`);
        });
        if (new Set(answers.map((a) => a.join("|"))).size !== answers.length) err(id, "answers repetidas");
      };
      const checkTrap = () => {
        if (level === 1) return it.trap && err(id, "HSK 1 no lleva trampas");
        // HSK 3: 2–3 trampas, y el alumno no sabe cuántas («Algunas fichas sobran»).
        if (level >= 3) {
          if (it.trap) err(id, "en HSK 3 las trampas van en traps (lista de 2–3)");
          if (!Array.isArray(it.traps) || it.traps.length < 2 || it.traps.length > 3) return err(id, "HSK 3 lleva 2–3 trampas en traps");
          it.traps.forEach((t, k) => {
            outside(t, `traps[${k}]`);
            if (t?.piece && pieces.includes(t.piece)) err(id, `la trampa «${t.piece}» ya está en la frase`);
          });
          if (new Set(it.traps.map((t) => t?.piece)).size !== it.traps.length) err(id, "trampas repetidas");
          return;
        }
        outside(it.trap, "trap");
        if (it.trap?.piece && pieces.includes(it.trap.piece)) err(id, "la trampa ya está en la frase");
      };
      if (it.type === "transforma") {
        if (pieces.includes("，")) err(id, "Transforma no lleva coma: cada ficha es una palabra");
        if (pieces.length < minTiles - 1 || pieces.length > maxTiles) err(id, `Transforma lleva ${minTiles - 1}–${maxTiles} fichas (tiene ${pieces.length})`);
        checkAnswers(it.answers);
        checkTrap();
        const f = it.from;
        if (typeof it.task !== "string" || !it.task.trim()) err(id, "Transforma necesita task (qué hay que hacer)");
        if (!f || !Array.isArray(f.pieces) || !Array.isArray(f.pinyin) || f.pieces.length !== f.pinyin.length || !ENDS.has(f.end) || typeof f.es !== "string") err(id, "from necesita pieces, pinyin, end y es");
        else {
          f.pieces.forEach((p, i) => {
            if (p !== "，" && (!HAN.test(p) || !known(p))) err(id, `from: pieza «${p}» no es palabra del nivel`);
            if (p !== "，" && !PINYIN.test(f.pinyin[i])) err(id, `from: pinyin «${f.pinyin[i]}» no es válido`);
          });
          if (f.pieces.join("") + f.end === pieces.join("") + it.end) err(id, "from es igual a la frase final");
        }
      }
      if (it.type === "error") {
        const e = it.error;
        if (pieces.includes("，")) err(id, "Encuentra el error no lleva coma");
        if (!e || (e.kind !== "swap" && e.kind !== "extra") || !Number.isInteger(e.index)) err(id, "error necesita kind (swap | extra) e index");
        else {
          outside(e, "error");
          if (e.kind === "swap" && (e.index < 0 || e.index >= pieces.length)) err(id, "error.index fuera de rango");
          if (e.kind === "swap" && e.piece === pieces[e.index]) err(id, "la pieza equivocada es igual a la correcta");
          if (e.kind === "extra" && (e.index < 0 || e.index > pieces.length)) err(id, "error.index fuera de rango (extra: 0..largo)");
        }
      }
      if (it.type === "ordena") {
        if (pieces.length < minTiles || pieces.length > maxTiles) err(id, `Ordena en HSK ${level} lleva ${minTiles}–${maxTiles} fichas (tiene ${pieces.length})`);
        checkTrap();
        checkAnswers(it.answers);
      }
      if (it.type === "elige" || it.type === "traza") {
        if (!Number.isInteger(it.gap) || it.gap < 0 || it.gap >= pieces.length) err(id, "gap fuera de rango");
      }
      if (it.type === "elige" && Number.isInteger(it.gap)) {
        const w = it.wrong;
        outside(w, "wrong");
        if (w?.piece === pieces[it.gap]) err(id, "wrong.piece es igual a la correcta");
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
  let level = 1;
  for (const f of files) {
    const data = readJson(f);
    level = data.metadata?.level ?? 1;
    const r = validate(data);
    total += r.count;
    r.used.forEach((w) => allUsed.add(w));
    console.log(`\n${f}: ${r.count} ejercicios, ${r.errors.length} errores`);
    for (const [p, t] of Object.entries(r.byPoint)) console.log(`  ${p}: ${JSON.stringify(t)}`);
    r.errors.forEach((e) => console.log("  ERROR " + e));
    if (r.errors.length) bad = true;
  }
  const words = LEVEL_WORDS[level] ?? HSK1;
  const covered = [...words].filter((w) => allUsed.has(w));
  const missing = [...words].filter((w) => !allUsed.has(w));
  console.log(`\nTotal: ${total} ejercicios. Cobertura HSK ${level}: ${covered.length}/${words.size} (${Math.round((covered.length / words.size) * 100)} %)`);
  console.log(`Faltan (${missing.length}): ${missing.join(" ")}`);
  process.exit(bad ? 1 : 0);
}
