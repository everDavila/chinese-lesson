import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { alsoReads, readingKey } from "../../src/lib/char-readings.ts";
import { toneRivals } from "../../src/lib/listening.ts";
import { seededRng, shuffled } from "../../src/lib/pairing.ts";
import { buildQuestions, hardestTonePair, markedParts, tonePair, type SoundCard } from "../../src/lib/sounds.ts";
import { splitPinyin, toneless } from "../../src/lib/pinyin.ts";
import { ALIKE, likeness, readHelp } from "../../src/lib/sound-likeness.ts";

const c = (hanzi: string, pinyin: string): SoundCard => ({ id: hanzi, hanzi, pinyin, meaning: "x" });
const pool = [c("百", "bǎi"), c("白", "bái"), c("摆", "bǎi"), c("吧", "ba"), c("爸", "bà"), c("八", "bā"), c("天", "tiān"), c("白天", "báitiān")];

test("las dos direcciones van mezcladas, mitad y mitad, y no siempre en el mismo orden", () => {
  const orders = new Set<string>();
  for (let seed = 0; seed < 20; seed++) {
    const words = [c("一", "yī"), c("二", "èr"), c("三", "sān"), c("四", "sì"), c("五", "wǔ"), c("六", "liù")];
    const dirs = buildQuestions(words, seededRng(seed)).map((q) => q.direction);
    assert.equal(dirs.filter((d) => d === "pinyin-hanzi").length, 3);
    assert.equal(dirs.filter((d) => d === "hanzi-pinyin").length, 3);
    orders.add(dirs.join(","));
  }
  assert.ok(orders.size > 1);
});

test("markedParts separa la vocal con tono para pintarla", () => {
  assert.deepEqual(markedParts("mǎi"), [{ text: "m", tone: null }, { text: "ǎ", tone: 3 }, { text: "i", tone: null }]);
  assert.deepEqual(markedParts("ba"), [{ text: "ba", tone: null }]);
  assert.equal(markedParts("báitiān").filter((p) => p.tone).map((p) => p.text).join(""), "áā");
});

test("tonePair: mismo sonido con otro tono da los dos tonos; otro sonido, null", () => {
  assert.deepEqual(tonePair("mǎi", "mài"), [3, 4]);
  assert.deepEqual(tonePair("mài", "mǎi"), [3, 4]);
  assert.equal(tonePair("mǎi", "lái"), null);
  assert.equal(tonePair("mǎi", "mǎi"), null);
});

test("hardestTonePair devuelve el par de tonos que más se cruzó", () => {
  const best = hardestTonePair([{ right: "mǎi", chosen: "mài" }, { right: "shǔ", chosen: "shù" }, { right: "shū", chosen: "shú" }, { right: "tiān", chosen: "chī" }]);
  assert.deepEqual(best, { tones: [3, 4], count: 2 });
  assert.equal(hardestTonePair([{ right: "tiān", chosen: "chī" }]), null);
});

test("cada pregunta lleva la respuesta, entre tres y cuatro opciones y ninguna repetida", () => {
  for (let seed = 0; seed < 50; seed++) {
    for (const q of buildQuestions(pool, seededRng(seed))) {
      assert.ok(q.options.some((o) => o.id === q.card.id));
      assert.ok(q.options.length >= 3 && q.options.length <= 4);
      assert.equal(new Set(q.options.map((o) => o.pinyin)).size, q.options.length, `pinyin repetido en ${q.card.hanzi}`);
      if (q.direction === "pinyin-hanzi") assert.equal(new Set(q.options.map((o) => o.hanzi)).size, q.options.length);
    }
  }
});

test("de pinyin a hanzi, ningún distractor tiene el mismo pinyin que la respuesta (百 y 摆 son bǎi)", () => {
  for (let seed = 0; seed < 80; seed++) {
    for (const q of buildQuestions(pool, seededRng(seed))) {
      if (q.direction !== "pinyin-hanzi") continue;
      for (const o of q.options) if (o.id !== q.card.id) assert.notEqual(o.pinyin, q.card.pinyin);
    }
  }
});

test("de hanzi a pinyin se completa con otros tonos aunque la práctica tenga pocas palabras", () => {
  const few = [c("百", "bǎi"), c("天", "tiān"), c("吃", "chī")];
  const q = [...Array(40).keys()].map((seed) => buildQuestions(few, seededRng(seed)).find((x) => x.direction === "hanzi-pinyin" && x.card.hanzi === "天")).find(Boolean);
  assert.ok(q);
  assert.ok(q.options.length >= 3);
  assert.ok(q.options.some((o) => o.id.startsWith("tono:")));
  assert.ok(q.options.some((o) => o.pinyin === "tiān"));
});

test("sin pinyin o con una sola palabra no hay preguntas", () => {
  assert.deepEqual(buildQuestions([c("百", "")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("百", "bǎi")], seededRng(1)), []);
});

test("la misma semilla da las mismas preguntas", () => {
  assert.deepEqual(buildQuestions(pool, seededRng(7)), buildQuestions(pool, seededRng(7)));
});

test("hardestTonePair puede devolver el tono neutro (5): la pantalla final debe nombrarlo", () => {
  assert.deepEqual(hardestTonePair([{ right: "bàba", chosen: "bàbà" }]), { tones: [4, 5], count: 1 });
});

const json = (path: string) => JSON.parse(readFileSync(new URL(`../../contenido/${path}`, import.meta.url), "utf8"));
const LEVELS: SoundCard[][] = [1, 2, 3].map((l) => json(`hsk3-level${l}.json`).words.map((w: { hanzi: string; pinyin: string }) => c(w.hanzi, w.pinyin.split("/")[0])));
const base = (p: string) => splitPinyin(p).map(toneless).join("");

test("HSK 1 a 3: ninguna respuesta falsa es otra lectura válida, ni hay dos opciones que se lean igual", () => {
  for (const words of LEVELS) {
    for (let seed = 0; seed < 60; seed++) {
      const rng = seededRng(seed);
      const mixed = shuffled(words, rng);
      const qs = buildQuestions(mixed.slice(0, 10), rng, mixed.slice(10, 60));
      assert.equal(qs.length, new Set(mixed.slice(0, 10).map((w) => w.hanzi)).size);
      for (const { card, direction, options } of qs) {
        assert.ok(options.length === 4 && options.includes(card), card.hanzi);
        assert.equal(new Set(options.map((o) => readingKey(o.pinyin))).size, 4, `${card.hanzi}: ${options.map((o) => o.pinyin)}`);
        for (const o of options) {
          if (o === card) continue;
          if (direction === "hanzi-pinyin") assert.ok(!alsoReads(card.hanzi, o.pinyin), `${card.hanzi} también es ${o.pinyin}`);
          else assert.ok(o.hanzi && !alsoReads(o.hanzi, card.pinyin), `${o.hanzi} también es ${card.pinyin}`);
        }
      }
    }
  }
});

test("HSK 1 a 3: las opciones no delatan la respuesta", () => {
  for (const [level, words] of LEVELS.entries()) {
    let pinyin = 0, given = 0, hanzi = 0, alike = 0;
    for (let seed = 0; seed < 60; seed++) {
      const rng = seededRng(seed);
      const mixed = shuffled(words, rng);
      for (const { card, direction, options } of buildQuestions(mixed.slice(0, 10), rng, mixed.slice(10, 210))) {
        if (direction === "pinyin-hanzi") {
          hanzi++;
          if (options.some((o) => o !== card && likeness(card.pinyin, o.pinyin) >= ALIKE)) alike++;
          continue;
        }
        pinyin++;
        // Delata si solo una lectura tiene hermana de tono y es la buena.
        const twins = options.filter((o) => options.some((p) => p !== o && base(p.pinyin) === base(o.pinyin)));
        if (twins.length === 2) given++;
      }
    }
    assert.ok(given / pinyin < 0.02, `HSK ${level + 1}: ${given} de ${pinyin} se adivinan`);
    assert.ok(alike / hanzi > 0.8, `HSK ${level + 1}: solo ${alike} de ${hanzi} con una parecida`);
  }
});

test("de hanzi a pinyin van dos parejas que solo cambian de tono, con palabras de verdad si las hay", () => {
  const words = [c("九", "jiǔ"), c("就", "jiù"), c("球", "qiú"), c("天", "tiān"), c("请", "qǐng")];
  for (let seed = 0; seed < 40; seed++) {
    const q = buildQuestions(words, seededRng(seed)).find((x) => x.card.hanzi === "九" && x.direction === "hanzi-pinyin");
    if (!q) continue;
    assert.ok(q.options.some((o) => o.hanzi === "就"));
    const groups = Map.groupBy(q.options, (o) => base(o.pinyin));
    assert.deepEqual([...groups.values()].map((g) => g.length), [2, 2]);
  }
});

test("los tonos falsos no tocan 一, 不 ni el tono neutro, ni suenan igual que la buena", () => {
  for (const [hanzi, pinyin] of [["一起", "yìqǐ"], ["不同", "bùtóng"], ["朋友", "péngyou"], ["你好", "nǐhǎo"], ["一点儿", "yìdiǎnr"]]) {
    for (let seed = 0; seed < 40; seed++) {
      const q = buildQuestions([c(hanzi, pinyin), c("天", "tiān"), c("水", "shuǐ"), c("书", "shū")], seededRng(seed)).find((x) => x.card.hanzi === hanzi && x.direction === "hanzi-pinyin");
      for (const o of q?.options ?? []) {
        if (o.id === hanzi || o.hanzi) continue;
        assert.ok(toneRivals(pinyin, o.pinyin), `${hanzi}: ${o.pinyin}`);
        if ("一不".includes(hanzi[0])) assert.equal(splitPinyin(o.pinyin)[0], splitPinyin(pinyin)[0]);
        if (hanzi === "朋友") assert.equal(splitPinyin(o.pinyin)[1], "you");
      }
    }
  }
});

test("al fallar dice en qué cambian, si se puede decir en una línea", () => {
  assert.equal(readHelp("jiǔ", "jiù")?.map((x) => x.text).join(""), "Cambia el tono: jiǔ y jiù.");
  assert.equal(readHelp("jiàoshì", "jiǎozi"), null);
  assert.equal(readHelp("bù hǎoyìsi", "méi yìsi"), null);
});

test("una partícula sin tono no es la única sin tilde", () => {
  for (let seed = 0; seed < 40; seed++) {
    const q = buildQuestions([c("吗", "ma"), c("买", "mǎi"), c("忙", "máng"), c("那", "nà"), c("天", "tiān")], seededRng(seed)).find((x) => x.card.hanzi === "吗" && x.direction === "hanzi-pinyin");
    for (const o of q?.options ?? []) assert.ok(!/[\u0300-\u036f]/.test(o.pinyin.normalize("NFD")), o.pinyin);
  }
});
