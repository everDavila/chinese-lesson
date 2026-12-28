import assert from "node:assert/strict";
import { test } from "node:test";
import { buildQuestions, soundAlikes, toneRivals, type ListenCard } from "../../src/lib/listening.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const c = (id: string, hanzi: string, pinyin: string): ListenCard => ({ id, hanzi, pinyin, meaning: id });
const pool = [c("a", "好", "hǎo"), c("b", "高", "gāo"), c("d", "疼", "téng"), c("e", "号", "hào"), c("f", "猫", "māo")];

test("cada pregunta lleva la respuesta y distractores distintos", () => {
  for (const q of buildQuestions(pool, seededRng(1))) {
    assert.equal(q.options.length, 3);
    assert.ok(q.options.some((o) => o.id === q.card.id));
    assert.equal(new Set(q.options.map((o) => o.hanzi)).size, 3);
  }
});

test("un distractor no suena igual que la respuesta (hǎo y hào)", () => {
  for (let seed = 0; seed < 100; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "a");
    assert.ok(q && !q.options.some((o) => o.id === "e"));
  }
});

test("sin distractores posibles la palabra se omite", () => {
  assert.deepEqual(buildQuestions([c("a", "好", "hǎo"), c("e", "号", "hào")], seededRng(1)), []);
  assert.deepEqual(buildQuestions([c("a", "好", "hǎo")], seededRng(1)), []);
});

test("con pocas palabras hay menos opciones, no menos de dos", () => {
  const qs = buildQuestions([c("a", "好", "hǎo"), c("b", "高", "gāo")], seededRng(1));
  assert.equal(qs.length, 2);
  assert.ok(qs.every((q) => q.options.length === 2));
});

test("hanzi repetidos cuentan una vez", () => {
  const qs = buildQuestions([c("a", "好", "hǎo"), c("a2", "好", "hǎo"), c("b", "高", "gāo")], seededRng(1));
  assert.equal(qs.length, 2);
});

const seen = [c("s1", "是", "shì"), c("s2", "岁", "suì"), c("s3", "事", "shì"), c("s4", "五", "wǔ"), c("s5", "丝", "sī"), c("s6", "飞机", "fēijī")];

test("las opciones suenan parecido: primero lo ya visto que se confunde con la respuesta", () => {
  for (let seed = 0; seed < 50; seed++) {
    const [q] = buildQuestions([c("a", "四", "sì"), c("b", "高", "gāo")], seededRng(seed), 3, seen);
    const wrong = q.options.filter((o) => o.id !== "a").map((o) => o.hanzi);
    assert.equal(wrong.length, 2);
    // 岁 y una de las dos que suenan «shì»; nunca las dos (se descartarían solas) ni 丝, que solo cambia de tono.
    assert.ok(wrong.includes("岁") && (wrong.includes("是") || wrong.includes("事")), wrong.join());
  }
});

test("las ya vistas solo son opciones: no se pregunta por ellas", () => {
  assert.deepEqual(buildQuestions([c("a", "四", "sì"), c("b", "高", "gāo")], seededRng(1), 3, seen).map((q) => q.card.id), ["a", "b"]);
});

test("soundAlikes deja solo lo que suena como la práctica y tiene significado", () => {
  const near = soundAlikes([c("a", "四", "sì")], [...seen, { ...c("s7", "十", "shí"), meaning: "" }], seededRng(1)).map((x) => x.hanzi);
  assert.ok(near.includes("岁") && !near.includes("飞机") && !near.includes("五") && !near.includes("丝") && !near.includes("十"));
});

test("desde HSK 2 una opción puede cambiar solo de tono, y nunca más de una", () => {
  const bought = [c("a", "买", "mǎi"), c("b", "高", "gāo"), c("d", "白", "bái")];
  const rivals = [c("s1", "卖", "mài"), c("s2", "埋", "mái"), c("s3", "来", "lái"), c("s4", "妹", "mèi"), c("s5", "在", "zài")];
  let times = 0;
  for (let seed = 0; seed < 200; seed++) {
    const near = soundAlikes(bought, rivals, seededRng(seed), true);
    const same = buildQuestions(bought, seededRng(seed), 3, near, true)[0].options.filter((o) => ["卖", "埋"].includes(o.hanzi));
    assert.ok(same.length <= 1);
    times += same.length;
    assert.ok(!buildQuestions(bought, seededRng(seed), 3, near)[0].options.some((o) => ["卖", "埋"].includes(o.hanzi)));
  }
  // Sale a menudo, pero no siempre: si fuera fija, se adivinaría la respuesta.
  assert.ok(times > 40 && times < 200, String(times));
});

test("parejas de solo tono: ni homófonas, ni tono neutro, ni las que el tercer tono iguala", () => {
  assert.ok(toneRivals("mǎi", "mài") && toneRivals("sījī", "sìjì") && toneRivals("nǎge", "nàge"));
  assert.ok(!toneRivals("shì", "shì") && !toneRivals("bā", "ba") && !toneRivals("mǎi", "méi"));
  // 3-3 suena 2-3.
  assert.ok(!toneRivals("mǎimǎ", "máimǎ"));
});
