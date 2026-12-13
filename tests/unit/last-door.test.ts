import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  classifyAttempt,
  currentWord,
  DECK_SIZE,
  fail,
  heardForGame,
  KEYS_TO_OPEN,
  LAST_DOOR_WORDS,
  MAX_BROKEN,
  newGame,
  nextStep,
  perfectRound,
  revengeDeck,
  spendWildcard,
  stripFillers,
  succeed,
  summarize,
  tabletMetrics,
  unusableHearing,
  type AzureReading,
  type Game,
} from "../../src/lib/last-door.ts";
import { matchHeard, type Assessment } from "../../src/lib/speaking-check.ts";

const dict = JSON.parse(readFileSync(new URL("../../data/characters.json", import.meta.url), "utf8")) as Record<string, { pinyin?: string[] }>;
const readings = (c: string) => dict[c]?.pinyin ?? [];
const word = (h: string) => LAST_DOOR_WORDS.find((w) => w.hanzi === h)!;
const deck = LAST_DOOR_WORDS.slice(0, DECK_SIZE);

const assessment = (accuracy: number): Assessment => ({
  status: "ok",
  heard: "",
  pron: accuracy,
  accuracy,
  fluency: 100,
  completeness: 100,
  words: [{ word: "x", accuracy, errorType: "None", syllables: [{ syllable: "x", accuracy }], phonemes: [] }],
});
const reading = (heard: string, expected: string, acc = 90): AzureReading => ({
  recognition: { status: "ok", heard },
  match: matchHeard(heard, word(expected), readings),
  assessment: assessment(acc),
});

test("el banco tiene 11 palabras distintas de hasta 4 caracteres, con pinyin y significado", () => {
  assert.equal(LAST_DOOR_WORDS.length, 11);
  assert.equal(new Set(LAST_DOOR_WORDS.map((w) => w.hanzi)).size, 11);
  assert.ok(!LAST_DOOR_WORDS.some((w) => w.hanzi === "水"), "水 se descartó: Azure oye 谁");
  assert.ok(LAST_DOOR_WORDS.every((w) => w.pinyin && w.meaning && [...w.hanzi].length <= 4));
  assert.equal(MAX_BROKEN, 3);
});

test("las palabras largas se leen sílaba por sílaba (图书馆, 不好意思)", () => {
  assert.equal(matchHeard("图书馆", word("图书馆"), readings).ok, true);
  assert.equal(matchHeard("不好意思。", word("不好意思"), readings).ok, true);
  assert.equal(matchHeard("图书", word("图书馆"), readings).ok, false);
});

test("classifyAttempt: encaja, casi según el modo, otra palabra, silencio", () => {
  assert.equal(classifyAttempt(reading("买", "买"), "principiante", false), "fit");
  assert.equal(classifyAttempt(reading("卖", "买"), "principiante", false), "casi");
  assert.equal(classifyAttempt(reading("卖", "买"), "intermedio", false), "casi");
  assert.equal(classifyAttempt(reading("卖", "买"), "avanzado", false), "wrong");
  assert.equal(classifyAttempt(reading("书", "买", 40), "principiante", false), "wrong");
  assert.equal(classifyAttempt({ recognition: { status: "silence" }, match: null, assessment: { status: "silence" } }, "avanzado", false), "noise");
  assert.equal(classifyAttempt({ recognition: { status: "error", detail: "x" }, match: null, assessment: { status: "silence" } }, "avanzado", false), "noise");
});

test("muletillas, otro idioma y capturas contaminadas no son respuesta (casos del log de producción)", () => {
  assert.equal(stripFillers("茶啊。"), "茶");
  assert.equal(heardForGame("卖了。", "卖"), "卖");
  assert.equal(heardForGame("嗯，不好意思。", "不好意思"), "不好意思");
  assert.equal(heardForGame("来，我好意思。", "不好意思"), "来我好意思");
  assert.equal(matchHeard(heardForGame("卖了。", "卖"), word("卖"), readings).ok, true);
  assert.equal(unusableHearing("啊。", "茶"), "filler");
  assert.equal(unusableHearing("呃。", "图书馆"), "filler");
  assert.equal(unusableHearing("My，uh。", "卖"), "foreign");
  assert.equal(unusableHearing("She。", "十"), "foreign");
  assert.equal(unusableHearing("都是我们。", "图书馆"), "crowded");
  assert.equal(unusableHearing("一个passenger see no。", "买"), "crowded");
  assert.equal(unusableHearing("Vendriyala pallavara。", "图书馆"), "foreign");
  // Una palabra equivocada de verdad sí cuenta.
  assert.equal(unusableHearing("是。", "四"), null);
  assert.equal(unusableHearing("吃啊。", "茶"), null);
  assert.equal(unusableHearing("不好意思。", "不好意思"), null);
  // Con la palabra esperada, ruido; sin ella (llamadas viejas), como antes.
  assert.equal(classifyAttempt(reading("啊", "茶", 40), "avanzado", false, "茶"), "noise");
  assert.equal(classifyAttempt(reading("是", "四", 40), "avanzado", false, "四"), "wrong");
  assert.equal(classifyAttempt(reading("茶", "茶"), "avanzado", false, "茶"), "fit");
});

test("lectura dudosa: otra sílaba pero la referencia aprobó todo, una sola vez", () => {
  // Otra sílaba para el libre (卖 por 书), pero la evaluación con referencia pasó.
  assert.equal(classifyAttempt(reading("卖", "书", 90), "avanzado", false), "doubtful");
  assert.equal(classifyAttempt(reading("卖", "书", 60), "principiante", false), "wrong");
});

test("dos aprobados seguidos de la referencia encajan aunque el libre oyera otra cosa (log: 四→是 77 y 81)", () => {
  // Primer intento: lectura dudosa. Segundo con la referencia otra vez ≥ 75: encaja.
  assert.equal(classifyAttempt(reading("是", "四", 77), "avanzado", false, "四"), "doubtful");
  assert.equal(classifyAttempt(reading("是", "四", 81), "avanzado", true, "四"), "trusted");
  assert.equal(classifyAttempt(reading("卖", "书", 90), "principiante", true), "trusted");
  // Si la referencia no aprueba, se raja como siempre.
  assert.equal(classifyAttempt(reading("是", "四", 74), "avanzado", true, "四"), "wrong");
  assert.equal(classifyAttempt(reading("是", "四", 40), "principiante", false, "四"), "wrong");
});

test("otro idioma con la referencia aprobada cuenta como lectura dudosa (log: 卖→«My» 86 y 79)", () => {
  assert.equal(classifyAttempt(reading("My，uh。", "卖", 86), "principiante", false, "卖"), "doubtful");
  assert.equal(classifyAttempt(reading("My。", "卖", 79), "principiante", true, "卖"), "trusted");
  // Sin aprobar, sigue siendo «no te escuché».
  assert.equal(classifyAttempt(reading("My。", "卖", 60), "principiante", false, "卖"), "noise");
  // Muletillas y otras voces nunca, aunque la nota salga alta.
  assert.equal(classifyAttempt(reading("嗯。", "四", 90), "principiante", false, "四"), "noise");
  assert.equal(classifyAttempt(reading("都是我们。", "图书馆", 90), "principiante", false, "图书馆"), "noise");
});

test("fallar raja y manda al final; fallar rajada rompe y no vuelve", () => {
  let g = newGame(deck, "principiante");
  const first = currentWord(g)!;
  const a = fail(g, {});
  assert.equal(a.broke, false);
  g = a.game;
  assert.equal(g.status[first.hanzi], "cracked");
  assert.equal(g.deck.at(-1), first);
  assert.equal(g.deck.length, DECK_SIZE);
  assert.equal(g.perfect, false);
  // Recorre hasta que vuelve la rajada.
  for (let i = 0; i < DECK_SIZE - 1; i++) g = succeed(g, { casi: false }).game;
  assert.equal(currentWord(g), first);
  const b = fail(g, { timeout: true });
  assert.equal(b.broke, true);
  assert.equal(b.game.status[first.hanzi], "broken");
  assert.equal(b.game.deck.length, 0);
  assert.equal(b.game.broken, 1);
});

test("la rajada que encaja al volver cuenta como «returned» y da llave", () => {
  let g = newGame(deck.slice(0, 2), "principiante");
  g = fail(g, {}).game;
  g = succeed(g, { casi: false }).game;
  const r = succeed(g, { casi: false });
  assert.equal(r.returning, true);
  assert.equal(r.game.keys, 2);
  assert.equal(summarize(r.game, deck).rows.find((x) => x.word === deck[0])?.outcome, "returned");
});

test("la sexta llave abre la puerta en el acto; la ronda perfecta sigue si no hubo grietas", () => {
  let g = newGame(deck, "principiante");
  let opened = false;
  for (let i = 0; i < KEYS_TO_OPEN; i++) ({ game: g, opened } = succeed(g, { casi: false }));
  assert.equal(opened, true);
  assert.equal(g.doorOpen, true);
  assert.equal(nextStep(g, false), "win");
  assert.equal(nextStep(g, true), "tablet");
  g = succeed(g, { casi: false }).game;
  g = succeed(g, { casi: false }).game;
  assert.equal(g.keys, KEYS_TO_OPEN, "tras abrir no se suman llaves");
  assert.equal(perfectRound(g), true);
  assert.equal(nextStep(g, true), "summary");
});

test("con la puerta abierta, un fallo en la ronda perfecta lleva al resumen", () => {
  let g = newGame(deck, "principiante");
  for (let i = 0; i < KEYS_TO_OPEN; i++) g = succeed(g, { casi: false }).game;
  g = fail(g, {}).game;
  assert.equal(nextStep(g, true), "summary");
});

test("tres rotas: la partida termina en el acto", () => {
  let g: Game = newGame(deck, "avanzado");
  // Rajar las tres primeras y luego romperlas al volver.
  for (let i = 0; i < 3; i++) g = fail(g, {}).game;
  for (let i = 0; i < DECK_SIZE - 3; i++) g = succeed(g, { casi: false }).game;
  assert.equal(nextStep(g, false), "tablet");
  g = fail(g, {}).game;
  g = fail(g, {}).game;
  assert.equal(nextStep(g, false), "tablet");
  g = fail(g, {}).game;
  assert.equal(g.broken, 3);
  assert.equal(nextStep(g, false), "lose");
});

test("ronda perfecta: comodín, rajada o «casi» fuera de principiante la anulan", () => {
  const g = newGame(deck, "intermedio");
  assert.equal(succeed(g, { casi: true }).game.perfect, false);
  assert.equal(succeed(newGame(deck, "principiante"), { casi: true }).game.perfect, true);
  assert.equal(succeed(g, { casi: false, wildcard: true }).game.perfect, false);
  assert.equal(spendWildcard(spendWildcard(g)).wildcards, 0);
});

test("resumen: mejor palabra entre las que encajaron, por mejorar una rota", () => {
  let g = newGame(deck, "principiante");
  g = succeed(g, { casi: false, scores: { accuracy: 80, fluency: 100, completeness: 100 } }).game;
  g = succeed(g, { casi: false, scores: { accuracy: 95, fluency: 100, completeness: 100 } }).game;
  const cracked = currentWord(g)!;
  g = fail(g, { heard: "书" }).game;
  const s = summarize(g, deck);
  assert.equal(s.best?.word, deck[1]);
  assert.equal(s.toImprove?.word, cracked);
  assert.deepEqual(s.rows.find((r) => r.word === cracked)?.heard, ["书"]);
});

test("revancha: rotas primero, luego rajadas, y completa hasta 8", () => {
  let g = newGame(deck, "avanzado");
  g = fail(g, {}).game; // deck[0] rajada
  g = fail(g, {}).game; // deck[1] rajada
  for (let i = 0; i < DECK_SIZE - 2; i++) g = succeed(g, { casi: false }).game;
  g = fail(g, {}).game; // deck[0] rota
  const r = revengeDeck(g, LAST_DOOR_WORDS);
  assert.equal(r.length, DECK_SIZE);
  assert.equal(r[0], deck[0]);
  assert.equal(r[1], deck[1]);
  assert.equal(new Set(r).size, DECK_SIZE);
});

test("medidas de la tablilla según la longitud", () => {
  assert.deepEqual(tabletMetrics(word("买")), { width: 62, hanziPx: 34, pinyinPx: 24 });
  assert.equal(tabletMetrics(word("图书馆")).width, 128);
  assert.deepEqual(tabletMetrics(word("不好意思")), { width: 150, hanziPx: 30, pinyinPx: 24 });
});
