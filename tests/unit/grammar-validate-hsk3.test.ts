import { test } from "node:test";
import assert from "node:assert/strict";
import { validate } from "../../scripts/gramatica-validar.mjs";

// Un Banco y un Ordena de HSK 3 hechos a mano: el validador acepta lo bueno y señala cada fallo.
const bank = () => ({
  id: "t-banco-1", type: "banco", status: "draft", es: "Abrí la puerta. Entró mi amigo. Se sentó.", why: "Complementos.",
  sentences: [
    { pieces: ["我", "把", "门", "打开", "了"], pinyin: ["wǒ", "bǎ", "mén", "dǎkāi", "le"], end: "。", es: "Abrí la puerta.", gap: 1 },
    { pieces: ["朋友", "进来", "了"], pinyin: ["péngyou", "jìnlai", "le"], end: "。", es: "Entró mi amigo.", gap: 1 },
    { pieces: ["他", "坐", "在", "椅子", "上"], pinyin: ["tā", "zuò", "zài", "yǐzi", "shang"], end: "。", es: "Se sentó en la silla.", gap: 2 },
  ],
  bank: [
    { piece: "把", pinyin: "bǎ" }, { piece: "进来", pinyin: "jìnlai" }, { piece: "在", pinyin: "zài" },
    { piece: "被", pinyin: "bèi", why: "Es la pasiva." }, { piece: "出去", pinyin: "chūqu", why: "Sale, no entra." },
  ],
});
const order = () => ({
  id: "t-ordena-1", type: "ordena", status: "draft", pieces: ["我", "把", "作业", "写", "完", "了"], pinyin: ["wǒ", "bǎ", "zuòyè", "xiě", "wán", "le"],
  end: "。", es: "Terminé la tarea.", why: "把 + cosa + verbo + resultado.", answers: [["我", "把", "作业", "写", "完", "了"]],
  traps: [{ piece: "被", pinyin: "bèi", why: "Pasiva." }, { piece: "很", pinyin: "hěn", why: "Sobra." }],
});
const run = (...items: object[]) => validate({ metadata: { level: 3 }, points: [{ id: "t", title: "T", items }] }).errors;

test("HSK 3: un Banco y un Ordena bien hechos pasan", () => {
  assert.deepEqual(run(bank(), order()), []);
});

test("Banco: la respuesta tiene que estar en el banco y lo que sobra lleva porqué", () => {
  const b = bank();
  b.bank[0] = { piece: "给", pinyin: "gěi" };
  const errors = run(b);
  assert.ok(errors.some((e) => e.includes("«把» no está en bank")));
  assert.ok(errors.some((e) => e.includes("«给» sobra y necesita why")));
});

test("Banco: lleva 3 frases y 5 palabras", () => {
  const b = bank();
  b.sentences.pop();
  assert.ok(run(b).some((e) => e.includes("3 frases")));
});

test("HSK 3: Ordena pide 2–3 trampas en traps y ninguna puede estar en la frase", () => {
  const one = order();
  one.traps = one.traps.slice(0, 1);
  assert.ok(run(one).some((e) => e.includes("2–3 trampas")));
  const inside = order();
  inside.traps[1] = { piece: "把", pinyin: "bǎ", why: "x" };
  assert.ok(run(inside).some((e) => e.includes("ya está en la frase")));
});

test("不: átono en V不V y en el complemento potencial; bú ante 4.º tono en lo demás", async () => {
  const { buPinyin } = await import("../../scripts/gramatica-validar.mjs");
  assert.deepEqual(buPinyin("去", "去", "qù"), ["bu"]);
  assert.ok(buPinyin("听", "懂", "dǒng").includes("bu"));
  assert.ok(buPinyin("回", "来", "lái").includes("bu"));
  assert.deepEqual(buPinyin("我", "去", "qù"), ["bú"]);
  assert.deepEqual(buPinyin("也", "懂", "dǒng"), ["bù"]);
});
