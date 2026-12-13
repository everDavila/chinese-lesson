import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRound, huntItems, LIVES, MIN_MS, nextLives, pointsFor, START_MS, timeLimitMs } from "../../src/lib/tone-hunt.ts";

const W = (hanzi: string, pinyin: string) => ({ hanzi, pinyin });

test("solo caracteres sueltos con tono 1–4 y una lectura", () => {
  const items = huntItems([
    W("书", "shū"),
    W("朋友", "péngyou"), // dos caracteres
    W("吗", "ma"), // neutro
    W("只", "zhī"), // lectura ambigua
    W("谁", "shéi/shuí"),
    W("书", "shū"), // repetida
  ]);
  assert.deepEqual(items, [{ hanzi: "书", syllable: "shu", pinyin: "shū", tone: 1 }]);
});

test("conserva la ü sin marca", () => {
  assert.equal(huntItems([W("绿", "lǜ")])[0]?.syllable, "lü");
});

const pool = [
  ...["书", "八", "天", "三", "家"].map((h) => W(h, "shū")),
  ...["人", "来", "年", "钱", "前"].map((h) => W(h, "rén")),
  ...["我", "好", "你", "买", "水"].map((h) => W(h, "wǒ")),
  ...["大", "是", "去", "看", "做"].map((h) => W(h, "dà")),
];

test("la ronda reparte los cuatro tonos por igual y no repite", () => {
  const round = buildRound(huntItems(pool), 12, Math.random);
  assert.equal(round.length, 12);
  assert.equal(new Set(round.map((i) => i.hanzi)).size, 12);
  for (const t of [1, 2, 3, 4]) assert.equal(round.filter((i) => i.tone === t).length, 3);
});

test("si falta un tono, el resto completa la ronda", () => {
  const round = buildRound(huntItems(pool.filter((w) => w.pinyin !== "wǒ")), 12, Math.random);
  assert.equal(round.length, 12);
  assert.ok(round.every((i) => i.tone !== 3));
});

test("la ronda no pide más de lo que hay", () => {
  assert.equal(buildRound(huntItems(pool), 99, Math.random).length, 20);
});

test("el tiempo baja con los aciertos y tiene piso", () => {
  assert.equal(timeLimitMs(0), START_MS);
  assert.ok(timeLimitMs(5) < timeLimitMs(0));
  assert.equal(timeLimitMs(100), MIN_MS);
});

test("los puntos premian rapidez y racha, con tope", () => {
  assert.equal(pointsFor(4000, 4000, 0), 150);
  assert.equal(pointsFor(0, 4000, 0), 100);
  assert.ok(pointsFor(2000, 4000, 0) < pointsFor(4000, 4000, 0));
  assert.equal(pointsFor(4000, 4000, 2), 210);
  assert.equal(pointsFor(4000, 4000, 50), 300); // tope ×2
  assert.equal(pointsFor(-500, 4000, 0), 100); // nunca baja de la base
});

test("cada tres aciertos seguidos devuelven un corazón, sin pasar del máximo", () => {
  assert.equal(nextLives(1, 1), 1);
  assert.equal(nextLives(1, 2), 1);
  assert.equal(nextLives(1, 3), 2);
  assert.equal(nextLives(2, 6), 3);
  assert.equal(nextLives(LIVES, 3), LIVES);
  assert.equal(nextLives(1, 0), 1); // una racha rota no cura
});

test("la ronda de repaso usa solo lo que se escapó y no repite", () => {
  const escaped = huntItems(pool).filter((i) => ["书", "人", "我"].includes(i.hanzi));
  const round = buildRound(escaped, 15, Math.random);
  assert.deepEqual(round.map((i) => i.hanzi).sort(), escaped.map((i) => i.hanzi).sort());
});

test("el contorno de cada tono sigue su curva", async () => {
  const { toneContour } = await import("../../src/lib/tone-sound.ts");
  const hz = (t: 1 | 2 | 3 | 4) => toneContour(t).map((p) => p.hz);
  const [a1, b1] = hz(1);
  assert.equal(a1, b1); // plano
  const [a2, b2] = hz(2);
  assert.ok(b2 > a2); // sube
  const [a4, b4] = hz(4);
  assert.ok(b4 < a4); // baja
  const [a3, mid3, b3] = hz(3);
  assert.ok(mid3 < a3 && b3 > mid3); // baja y sube
  assert.ok(b3 > a3); // y acaba más alto de donde empezó
  for (const t of [1, 2, 3, 4] as const) {
    const pts = toneContour(t);
    assert.equal(pts[0].at, 0);
    assert.equal(pts[pts.length - 1].at, 1);
    assert.ok(pts.every((p) => p.hz >= 150 && p.hz <= 300));
  }
});

test("el significado viaja con la palabra, si lo trae", () => {
  const [con, sin] = huntItems([{ hanzi: "书", pinyin: "shū", meaning: "libro" }, W("八", "bā")]);
  assert.equal(con.meaning, "libro");
  assert.equal("meaning" in sin, false);
});
