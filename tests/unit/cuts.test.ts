import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildCutQuestions, checkCuts, cutTitle, parseCuts, plainText, type CutSentence } from "../../src/lib/cuts.ts";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const { sentences } = read("contenido/cortes/muestra.json") as { sentences: CutSentence[] };
type Item = { id: string; pieces?: string[] };
const items = new Map<number, Item[]>([1, 2, 3].map((l) => [l, read(`contenido/gramatica/hsk-${l}.json`).points.flatMap((p: { items: Item[] }) => p.items)]));
const explained = new Map<string, string[]>(read("contenido/gramatica/descompon-hsk-1.json").frases.map((f: { id: string; piezas: { significa: string }[] }) => [f.id, f.piezas.map((p) => p.significa)]));
const questionsOf = (l: number) => buildCutQuestions(sentences.filter((s) => s.level === l), items.get(l)!, l === 1 ? explained : undefined);
const piecesOf = (s: CutSentence) => items.get(s.level)!.find((i) => i.id === s.id)!.pieces!;
const must = (cuts: string) => new Set(parseCuts(cuts).gaps.flatMap((g, i) => (g === "must" ? [i] : [])));

test("cada corte corresponde a su oración, 24 por nivel y sin repetir", () => {
  const all = [1, 2, 3].flatMap(questionsOf);
  assert.ok(all.every((q) => q.es && q.end && q.hint && q.words.every((w) => w.zh && w.pinyin && w.es)));
  for (const l of [1, 2, 3]) assert.equal(sentences.filter((s) => s.level === l).length, 24);
  assert.equal(new Set(sentences.map((s) => plainText(s.cuts))).size, sentences.length);
  assert.throws(() => buildCutQuestions([{ ...sentences[0], cuts: "我|想" }], items.get(1)!), /no corresponde a su oración/);
  assert.throws(() => buildCutQuestions([{ ...sentences.find((s) => s.means)!, means: ["uno"] }], items.get(1)!), /significados/);
});

test("las piezas de gramática nunca se cortan donde el ejercicio dice que hay una sola palabra", () => {
  const split = sentences.flatMap((s) => {
    const { gaps } = parseCuts(s.cuts);
    let at = -1;
    return piecesOf(s).slice(0, -1).flatMap((p) => (gaps[(at += p.length)] === "never" ? [`${s.cuts} tras ${p}`] : []));
  });
  assert.deepEqual(split, []);
});

test("y todo lo obligatorio es un límite entre piezas: nada discutible se exige", () => {
  for (const s of sentences) {
    const ends = new Set<number>();
    let at = -1;
    for (const p of piecesOf(s)) ends.add((at += p.length));
    for (const i of must(s.cuts)) assert.ok(ends.has(i), `${s.cuts} en ${i}`);
  }
});

test("un corte opcional vale puesto o no; pegar y partir se explican con sus palabras", () => {
  const cuts = "大~雪|把|草地|变~成~了|白色";
  const right = must(cuts);
  assert.equal(checkCuts(cuts, right).ok, true);
  assert.equal(checkCuts(cuts, new Set([...right, 0, 5, 6])).ok, true);
  const wrong = new Set(right);
  wrong.delete(2);
  assert.equal(checkCuts(cuts, wrong).grade, "partial");
  wrong.add(3);
  assert.deepEqual(checkCuts(cuts, wrong, ["大", "雪", "把", "草地", "变成", "了", "白色"]), {
    ok: false, grade: "wrong", missed: [2], extra: [3], glued: [["把", "草地"]], split: ["草地"], wrongWords: [2, 3], accepted: ["大雪", "变成了"],
  });
});

test("el título dice qué pasó: faltaron, sobraron o las dos cosas", () => {
  const title = (...marked: number[]) => cutTitle(checkCuts("我|想|给|妈妈|打~电话", new Set(marked)));
  assert.equal(title(0, 1, 2, 4), "¡Muy bien!");
  assert.equal(title(0, 1, 2), "Casi: un solo fallo");
  assert.equal(title(0), "Te faltaron 3 separaciones");
  assert.equal(title(0, 1, 2, 3, 4, 6), "Separaste 2 de más");
  assert.equal(title(0, 1, 2, 3), "No era así");
});

test("junto a un signo no se corta ni se exige", () => {
  const { chars, gaps } = parseCuts("外面|很|冷，明天|可能");
  assert.equal(chars[4], "，");
  assert.deepEqual(gaps.slice(2, 5), ["must", "sign", "sign"]);
});

test("las palabras mostradas nunca se corrigen, y separarlo todo junto o suelto se reconoce como válido", () => {
  for (const l of [1, 2, 3]) for (const q of questionsOf(l)) {
    const { gaps, chars } = parseCuts(q.cuts);
    const words = q.words.map((w) => w.zh);
    const shown = new Set<number>();
    let at = -1;
    for (const w of words) {
      at += w.length;
      if (gaps[at] !== "sign" && at < gaps.length) shown.add(at);
      if (gaps[at] === "sign" && /，/.test(chars[at + 1])) at++;
    }
    const asShown = checkCuts(q.cuts, shown, words);
    assert.deepEqual([asShown.ok, asShown.accepted, asShown.wrongWords], [true, [], []], q.cuts);
    assert.equal(checkCuts(q.cuts, must(q.cuts), words).ok, true, q.cuts);
  }
  assert.deepEqual(checkCuts("我|想|给|妈妈|打~电话", new Set([0, 1, 2, 4, 5]), ["我", "想", "给", "妈妈", "打电话"]).accepted, ["打 | 电话"]);
});
