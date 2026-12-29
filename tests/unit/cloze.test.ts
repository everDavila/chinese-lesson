import assert from "node:assert/strict";
import { test } from "node:test";
import { blank, buildQuestions, clashes, clozeExtras, clozeHelp, pickSentence, sentenceChunks, standsAlone, wordClasses, type ClozeCard } from "../../src/lib/cloze.ts";
import { seededRng } from "../../src/lib/pairing.ts";

const card = (id: string, hanzi: string, ...zh: string[]): ClozeCard => ({
  id,
  hanzi,
  pinyin: id,
  meaning: id,
  sentences: zh.map((s, i) => ({ zh: s, pinyin: "", es: "", master: s.startsWith("*") && i >= 0 })).map((s) => ({ ...s, zh: s.zh.replace(/^\*/, "") })),
});

test("blank parte la frase por la palabra", () => {
  assert.deepEqual(blank("我喜欢猫。", "喜欢"), { before: "我", after: "猫。" });
});

test("blank rechaza la palabra ausente o repetida (se delataría)", () => {
  assert.equal(blank("我爱猫。", "喜欢"), null);
  assert.equal(blank("我看看书。", "看"), null);
  assert.equal(blank("我看书。", ""), null);
});

test("pickSentence prefiere la maestra y salta las que no sirven", () => {
  const c = card("a", "猫", "我爱狗。", "我有一只猫。", "*猫很可爱。");
  assert.equal(pickSentence(c)?.zh, "猫很可爱。");
  assert.equal(pickSentence(card("b", "猫", "我爱狗。", "猫猫猫。")), null);
});

const pool = [card("a", "猫", "我有一只猫。"), card("b", "狗", "他有一只狗。"), card("c", "喜欢", "我喜欢你。"), card("d", "学习", "我爱学习。"), card("e", "学", "我去学校。")];

test("cada pregunta lleva la respuesta y distractores distintos", () => {
  for (const q of buildQuestions(pool, seededRng(1))) {
    assert.ok(q.options.some((o) => o.id === q.card.id));
    assert.equal(new Set(q.options.map((o) => o.hanzi)).size, q.options.length);
    assert.ok(q.options.length >= 2 && q.options.length <= 4);
    assert.equal(q.before + q.card.hanzi + q.after, q.sentence.zh);
  }
});

test("un distractor no contiene la respuesta ni está contenido en ella", () => {
  for (let seed = 0; seed < 60; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "d");
    assert.ok(q && !q.options.some((o) => o.id === "e"));
  }
});

test("se prefieren distractores de la misma longitud", () => {
  for (let seed = 0; seed < 60; seed++) {
    const q = buildQuestions(pool, seededRng(seed)).find((x) => x.card.id === "a");
    assert.ok(q);
    const others = q.options.filter((o) => o.id !== "a");
    assert.ok(others.some((o) => o.hanzi.length === 1));
  }
});

test("sin frase con hueco la palabra se omite (pero sirve de distractor); sin distractores también", () => {
  assert.deepEqual(buildQuestions([card("a", "猫", "我爱狗。"), card("b", "狗", "他有一只狗。")], seededRng(1)).map((q) => q.card.id), ["b"]);
  assert.deepEqual(buildQuestions([card("a", "猫", "我有一只猫。")], seededRng(1)), []);
});

const w = (hanzi: string, meaning: string, classes: string[], ...zh: string[]): ClozeCard => ({ ...card(hanzi, hanzi, ...zh), meaning, classes });

test("una frase que es solo el hueco queda para cuando no hay otra", () => {
  assert.equal(pickSentence(card("a", "错", "*错。", "水喝错了。"))?.zh, "水喝错了。");
  assert.equal(pickSentence(card("a", "错", "错。"))?.zh, "错。");
});

test("los tipos secundarios, entre paréntesis, no cuentan", () => {
  assert.deepEqual(wordClasses("数、（副）"), ["数"]);
  assert.deepEqual(wordClasses("名、动"), ["名", "动"]);
  assert.deepEqual(wordClasses(null), []);
});

test("no es opción lo que también podría valer; lo que el español distingue, sí", () => {
  assert.ok(clashes(w("进去", "entrar (alejándose)", ["动"]), w("进来", "entrar (hacia quien habla)", ["动"])));
  assert.ok(clashes(w("星期日", "domingo", ["名"]), w("星期天", "domingo", ["名"])));
  assert.ok(clashes(w("吗", "partícula de pregunta", ["助"]), w("呢", "partícula", ["助"])));
  assert.ok(clashes(w("张", "clasificador de objetos planos", ["量"]), w("个", "clasificador general", ["量"])));
  assert.ok(!clashes(w("张", "clasificador de objetos planos", ["量"]), w("件", "clasificador de ropa", ["量"])));
  assert.ok(!clashes(w("哥哥", "hermano mayor", ["名"]), w("妹妹", "hermana menor", ["名"])));
});

test("las opciones son del mismo tipo de palabra, y las ya vistas completan", () => {
  const batch = [w("眼睛", "ojo", ["名"], "你的眼睛真漂亮。"), w("比", "que", ["介"], "我比他高。"), w("最", "el más", ["副"], "这个最贵。"), w("长", "largo", ["形"], "这条路很长。")];
  const seen = [w("衣服", "ropa", ["名"]), w("房间", "habitación", ["名"]), w("老师", "maestro", ["名"]), w("手", "mano", ["名"]), w("写", "escribir", ["动"])];
  for (let seed = 0; seed < 40; seed++) {
    const extras = clozeExtras(batch, seen, seededRng(seed));
    assert.equal(extras.length, 3);
    assert.ok(!extras.some((x) => x.hanzi === "写"));
    const q = buildQuestions(batch, seededRng(seed), 4, extras).find((x) => x.card.hanzi === "眼睛");
    assert.ok(q && q.options.every((o) => o.classes?.includes("名")), q?.options.map((o) => o.hanzi).join());
    assert.ok(!buildQuestions(batch, seededRng(seed), 4, extras).some((x) => x.card.id === "衣服"), "por una ya vista no se pregunta");
  }
});

test("la frase se corta entre palabras y los signos van con la anterior", () => {
  const c: ClozeCard = { ...w("不但", "no solo", ["连"]), sentences: [{ zh: "他不但会说汉语，还会写汉字。", pinyin: "Tā búdàn huì shuō Hànyǔ, hái huì xiě Hànzì.", es: "" }] };
  const [q] = buildQuestions([c, w("虽然", "aunque", ["连"])], seededRng(1));
  assert.deepEqual(sentenceChunks(q), { before: ["他"], after: ["会", "说", "汉语，", "还", "会", "写", "汉字。"] });
});

test("al fallar con una partícula de significado largo, el panel dice cuál era", () => {
  const de = w("地", "partícula que une la manera con el verbo", ["助"]);
  assert.equal(clozeHelp(de, w("得", "partícula que introduce el complemento de grado o resultado", ["助"])), "得 introduce el complemento de grado o resultado.");
  assert.equal(clozeHelp(w("眼睛", "ojo", ["名"]), w("衣服", "ropa", ["名"])), "眼睛 es «ojo».");
});

test("una palabra que ya se lee en la frase no es opción si hay otras", () => {
  const batch = [w("茶", "té", ["名"], "我的朋友喝茶。"), w("朋友", "amigo", ["名"]), w("书", "libro", ["名"]), w("水", "agua", ["名"]), w("手", "mano", ["名"])];
  for (let seed = 0; seed < 40; seed++) assert.ok(!buildQuestions(batch, seededRng(seed))[0].options.some((o) => o.hanzi === "朋友"));
});

test("standsAlone distingue la palabra suelta del trozo de otra", () => {
  assert.equal(standsAlone("我在读书。", "Wǒ zài dúshū.", "读"), false);
  assert.equal(standsAlone("是谁在读？", "Shì shéi zài dú?", "读"), true);
  assert.equal(standsAlone("大家好！", "Dàjiā hǎo!", "家"), false);
  // 了 pegado no la hace otra palabra; con el pinyin que no encaja no se sabe.
  assert.equal(standsAlone("电视坏了。", "Diànshì huàile.", "坏"), true);
  assert.equal(standsAlone("2014年要到来了。", "Èr líng yī sì nián yào dàolái le.", "年"), true);
});

test("pickSentence prefiere la frase donde la palabra va suelta, sin saltarse la maestra", () => {
  const a = { zh: "大家好！", pinyin: "Dàjiā hǎo!", es: "" };
  const b = { zh: "我家有五口人。", pinyin: "Wǒ jiā yǒu wǔ kǒu rén.", es: "" };
  const c = { ...card("a", "家"), sentences: [a, b] };
  assert.equal(pickSentence(c)?.zh, b.zh);
  assert.equal(pickSentence({ ...c, sentences: [{ ...a, master: true }, b] })?.zh, a.zh);
  assert.equal(pickSentence({ ...c, sentences: [a] })?.zh, a.zh);
});
