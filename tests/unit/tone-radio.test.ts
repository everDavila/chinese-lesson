import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHARGES,
  HEAL_EVERY,
  hit,
  isComplete,
  isLast,
  miss,
  newGame,
  next,
  phraseView,
  recovered,
  rematchOrder,
  resample,
  sequence,
  strokeError,
  tapVerdict,
  toneCurve,
  toneHeight,
  verdict,
  type HuntItem,
  type HuntTone,
  type Point,
} from "../../src/lib/tone-radio.ts";

const item = (hanzi: string, tone: HuntTone): HuntItem => ({ hanzi, syllable: hanzi, pinyin: hanzi, tone });
const FAMILIA = [item("妈", 1), item("爸", 4), item("奶", 3), item("孩", 2), item("哥", 1), item("姐", 3)];

/** Un generador repetible. */
function lcg(seed = 7) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Un trazo de izquierda a derecha que sigue la curva de un tono, con un desvío fijo. */
function stroke(tone: HuntTone, offset = 0, count = 30): Point[] {
  return Array.from({ length: count }, (_, i) => ({ x: i / (count - 1), y: toneHeight(tone, i / (count - 1)) + offset }));
}

test("las plantillas son los cuatro contornos: plano, sube, baja y sube, baja", () => {
  assert.equal(toneHeight(1, 0), toneHeight(1, 1));
  assert.ok(toneHeight(2, 1) > toneHeight(2, 0));
  assert.ok(toneHeight(3, 0.4) < toneHeight(3, 0) && toneHeight(3, 0.4) < toneHeight(3, 1));
  assert.ok(toneHeight(4, 1) < toneHeight(4, 0));
  assert.equal(toneCurve(2, 5).length, 5);
});

test("un trazo ideal de cada tono es acierto y no se confunde con los demás", () => {
  for (const t of [1, 2, 3, 4] as HuntTone[]) {
    const ys = resample(stroke(t))!;
    assert.ok(ys, `el trazo del tono ${t} cuenta`);
    assert.equal(verdict(strokeError(ys, t)), "hit");
    for (const other of [1, 2, 3, 4] as HuntTone[]) {
      if (other !== t) assert.notEqual(verdict(strokeError(ys, other)), "hit", `tono ${t} contra la plantilla ${other}`);
    }
  }
});

test("un trazo torcido pero con la forma es acierto; uno muy desviado es cerca o lejos", () => {
  assert.equal(verdict(strokeError(resample(stroke(4, -0.08))!, 4)), "hit");
  assert.equal(verdict(strokeError(resample(stroke(2, 0.25))!, 2)), "near");
  assert.equal(verdict(strokeError(resample(stroke(1))!, 4)), "far");
});

test("un trazo corto no cuenta: pocos puntos o poco recorrido", () => {
  assert.equal(resample(stroke(1, 0, 5)), null);
  assert.equal(resample(stroke(1).map((p) => ({ ...p, x: p.x * 0.2 }))), null);
});

test("con huecos en el recorrido se interpolan", () => {
  const sparse = [0, 0.05, 0.1, 0.15, 0.2, 0.9, 0.95, 1].map((x) => ({ x, y: toneHeight(2, x) }));
  const ys = resample(sparse)!;
  assert.equal(ys.length, 12);
  assert.equal(verdict(strokeError(ys, 2)), "hit");
});

test("tocar una silueta: la misma acierta, una vecina es cerca, una lejana es lejos", () => {
  assert.equal(tapVerdict(3, 3), "hit");
  assert.equal(tapVerdict(2, 3), "near");
  assert.equal(tapVerdict(1, 4), "far");
});

test("nivel 1: doce fragmentos, cada carácter dos veces y sin repetir seguidos", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const order = sequence(FAMILIA, 1, lcg(seed));
    assert.equal(order.length, 12);
    assert.ok(order.every((it, i) => i === 0 || it !== order[i - 1]));
    for (const it of FAMILIA) assert.equal(order.filter((x) => x === it).length, 2);
  }
});

test("nivel 2: los seis distintos, una vez cada uno", () => {
  const order = sequence(FAMILIA, 2, lcg(3));
  assert.equal(order.length, 6);
  assert.equal(new Set(order).size, 6);
});

test("la grabación se completa con lo recuperado y los huecos salen como ▒", () => {
  assert.equal(phraseView(0, 12), "▒▒，▒▒▒");
  assert.equal(phraseView(12, 12), "奶奶，我爱你");
  assert.equal(phraseView(2, 12, true), "奶奶，我爱你");
  // 5 caracteres entre 12 fragmentos: uno nuevo cada 2,4 aciertos.
  assert.equal(phraseView(3, 12), "奶▒，▒▒▒");
  assert.equal(phraseView(6, 12), "奶奶，▒▒▒");
  assert.equal(phraseView(8, 12), "奶奶，我▒▒");
  assert.equal(phraseView(3, 6), "奶奶，▒▒▒");
});

test("tres aciertos seguidos devuelven una carga, sin pasar del máximo", () => {
  let g = { ...newGame(FAMILIA), charges: CHARGES - 1 };
  let healed = false;
  for (let i = 0; i < HEAL_EVERY; i++) {
    const step = hit(g);
    assert.equal(step.kind, "hit");
    g = step.game;
    if (step.kind === "hit" && step.healed) healed = true;
    g = next(g);
  }
  assert.ok(healed);
  assert.equal(g.charges, CHARGES);
  // Con la batería llena, la racha completa no suma de más y lo dice.
  g = { ...g, streak: HEAL_EVERY - 1 };
  const full = hit(g);
  assert.equal(full.kind === "hit" && full.completedStreak, true);
  assert.equal(full.kind === "hit" && full.healed, false);
  assert.equal(full.game.charges, CHARGES);
});

test("cerca da un reintento gratis una sola vez; lejos o el segundo fallo gasta una carga", () => {
  const g = newGame(FAMILIA);
  const first = miss(g, true);
  assert.equal(first.kind, "retry");
  assert.equal(first.game.charges, CHARGES);
  assert.equal(first.game.attempt, 1);
  const second = miss(first.game, true);
  assert.equal(second.kind, "lost");
  assert.equal(second.game.charges, CHARGES - 1);
  assert.equal(second.game.results[0], false);
  assert.equal(miss(g, false).kind, "lost");
});

test("un reintento gratis no rompe la racha; un fallo definitivo sí", () => {
  const g = { ...newGame(FAMILIA), streak: 2 };
  assert.equal(miss(g, true).game.streak, 2);
  assert.equal(miss({ ...g, attempt: 1 }, true).game.streak, 0);
});

test("la partida termina sin batería o en el último fragmento; la grabación es entera solo con batería", () => {
  let g = newGame(FAMILIA);
  assert.equal(isLast(g), false);
  for (let i = 0; i < CHARGES; i++) g = miss({ ...g, attempt: 1 }, false).game;
  assert.equal(isLast(g), true);
  assert.equal(isComplete(g), false);

  let ok = newGame(FAMILIA);
  for (let i = 0; i < FAMILIA.length; i++) {
    const step = hit(ok);
    ok = isLast(step.game) ? step.game : next(step.game);
  }
  assert.equal(isLast(ok), true);
  assert.equal(isComplete(ok), true);
  assert.equal(recovered(ok), FAMILIA.length);
});

test("la revancha abre con los fragmentos perdidos y conserva el total", () => {
  let g = newGame(FAMILIA);
  g = hit(g).game; // 妈 recuperado
  g = next(g);
  g = miss({ ...g, attempt: 1 }, false).game; // 爸 perdido
  g = next(g);
  g = hit(g).game; // 奶 recuperado
  const order = rematchOrder(g);
  assert.equal(order.length, FAMILIA.length);
  assert.equal(order[0].hanzi, "爸");
  assert.equal(new Set(order).size, FAMILIA.length);
});

test("el episodio de Familia da seis fragmentos con los cuatro tonos y su significado en borrador", async () => {
  const { EPISODE_FAMILIA, episodeItems } = await import("../../src/lib/radio-episodes.ts");
  const chars = { 妈: { pinyin: ["mā"] }, 爸: { pinyin: ["bà"] }, 奶: { pinyin: ["nǎi"] }, 孩: { pinyin: ["hái"] }, 哥: { pinyin: ["gē"] }, 姐: { pinyin: ["jiě"] } };
  const items = episodeItems(EPISODE_FAMILIA, chars);
  assert.deepEqual(items.map((i) => i.hanzi), ["妈", "爸", "奶", "孩", "哥", "姐"]);
  assert.deepEqual(items.map((i) => i.tone), [1, 4, 3, 2, 1, 3]);
  assert.ok(items.every((i) => i.meaning));
  // Un carácter sin pinyin en los datos se omite en vez de romper.
  assert.equal(episodeItems(EPISODE_FAMILIA, { 妈: { pinyin: ["mā"] } }).length, 1);
});
