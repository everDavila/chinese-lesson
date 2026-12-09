import assert from "node:assert/strict";
import { test } from "node:test";
import {
  captured,
  CHARGES,
  HEAL_EVERY,
  hit,
  isComplete,
  isLast,
  messageView,
  miss,
  newGame,
  next,
  recovered,
  rematchOrder,
  resample,
  revealedWords,
  sequence,
  strokeError,
  tapVerdict,
  toneCurve,
  toneHeight,
  verdict,
  type Game,
  type HuntItem,
  type HuntTone,
  type MessageWord,
  type Point,
} from "../../src/lib/tone-radio.ts";

const item = (hanzi: string, tone: HuntTone): HuntItem => ({ hanzi, syllable: hanzi, pinyin: hanzi, tone });
const FAMILIA = [item("妈", 1), item("爸", 4), item("奶", 3), item("孩", 2), item("哥", 1), item("姐", 3)];
const MESSAGE: MessageWord[] = [
  { fragment: "妈", hanzi: "妈妈", pinyin: "māma", es: "mamá" },
  { fragment: "爸", hanzi: "爸爸", pinyin: "bàba", es: "papá" },
  { fragment: "奶", hanzi: "奶奶", pinyin: "nǎinai", es: "abuela" },
  { fragment: "孩", hanzi: "孩子", pinyin: "háizi", es: "niño" },
  { fragment: "哥", hanzi: "哥哥", pinyin: "gēge", es: "hermano mayor" },
  { fragment: "姐", hanzi: "姐姐", pinyin: "jiějie", es: "hermana mayor" },
];

/** Un generador repetible. */
function lcg(seed = 7) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

/** Un trazo de izquierda a derecha que sigue la curva de un tono, con un desvío fijo. */
function stroke(tone: HuntTone, offset = 0, count = 30): Point[] {
  return Array.from({ length: count }, (_, i) => ({ x: i / (count - 1), y: toneHeight(tone, i / (count - 1)) + offset }));
}

/** Juega la partida entera: `plays[i]` dice si el fragmento i se acierta (false = se pierde del todo). */
function play(order: HuntItem[], plays: (i: number) => boolean): Game {
  let g = newGame(order);
  for (let i = 0; i < order.length; i++) {
    g = plays(g.index) ? hit(g).game : miss({ ...g, attempt: 1 }, false).game;
    if (isLast(g)) break;
    g = next(g);
  }
  return g;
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

test("la secuencia son dos pasadas completas, cada una con todos los caracteres, y nunca repite seguido", () => {
  for (let seed = 1; seed <= 30; seed++) {
    const order = sequence(FAMILIA, lcg(seed));
    assert.equal(order.length, 12);
    assert.ok(order.every((it, i) => i === 0 || it !== order[i - 1]), "sin repetir seguido");
    for (const pass of [order.slice(0, 6), order.slice(6)]) assert.equal(new Set(pass).size, 6, "cada pasada trae los seis");
  }
  assert.equal(sequence([FAMILIA[0]], lcg()).length, 2);
});

test("la grabación destapa cada palabra al recuperar su carácter; las pendientes salen como ▒", () => {
  assert.equal(messageView(MESSAGE, new Set()), "▒▒，▒▒，▒▒，▒▒，▒▒，▒▒");
  assert.equal(messageView(MESSAGE, new Set(["妈"])), "妈妈，▒▒，▒▒，▒▒，▒▒，▒▒");
  assert.equal(messageView(MESSAGE, new Set(["奶", "姐"])), "▒▒，▒▒，奶奶，▒▒，▒▒，姐姐");
  assert.equal(messageView(MESSAGE, new Set(["妈", "爸", "奶", "孩", "哥", "姐"])), "妈妈，爸爸，奶奶，孩子，哥哥，姐姐");
  // Un carácter que no es de ninguna palabra no destapa nada.
  assert.equal(revealedWords(MESSAGE, new Set(["你"])), 0);
  assert.equal(revealedWords(MESSAGE, new Set(["妈", "孩"])), 2);
});

test("recuperar un carácter dos veces no destapa más; fallar una pasada y acertar la otra sí", () => {
  // Un carácter repetido: dos fragmentos recuperados, una sola palabra destapada.
  let g = newGame([FAMILIA[0], FAMILIA[1], FAMILIA[0]]);
  g = hit(g).game;
  g = next(g);
  g = miss({ ...g, attempt: 1 }, false).game; // 爸 se pierde
  g = next(g);
  g = hit(g).game; // 妈 otra vez
  assert.equal(recovered(g), 2);
  assert.deepEqual([...captured(g)], ["妈"]);
  assert.equal(revealedWords(MESSAGE, captured(g)), 1);

  // Fallar una pasada y acertar la otra sí destapa: 妈 se pierde y se recupera después.
  const rescued = play([FAMILIA[0], FAMILIA[1], FAMILIA[0], FAMILIA[1]], (i) => i !== 0);
  assert.deepEqual([...captured(rescued)].sort(), ["妈", "爸"].sort());
  assert.equal(isComplete(rescued), true);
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

test("la partida termina al recuperar todo, sin batería o al acabarse los fragmentos", () => {
  // Recuperar todo termina antes de agotar la segunda pasada: no hace falta repetir lo ya capturado.
  const order = sequence(FAMILIA, lcg(4));
  const won = play(order, () => true);
  assert.equal(isComplete(won), true);
  assert.equal(won.index, 5, "se acaba en el sexto fragmento, sin la segunda pasada");

  // Sin batería: tres pérdidas seguidas.
  const dark = play(order, () => false);
  assert.equal(dark.charges, 0);
  assert.equal(isLast(dark), true);
  assert.equal(isComplete(dark), false);

  // Se acaban los fragmentos sin haber recuperado todo: pierde los dos intentos de 妈 pero conserva batería.
  const short = [FAMILIA[0], FAMILIA[1], FAMILIA[0], FAMILIA[1]];
  const g = play(short, (i) => i === 1 || i === 3);
  assert.equal(g.charges, CHARGES - 2);
  assert.equal(isComplete(g), false);
  assert.equal(isLast(g), true);
  assert.equal(g.index, 3);
});

test("la segunda pasada rescata lo que se escapó en la primera y completa la grabación", () => {
  const order = [...FAMILIA, ...FAMILIA];
  const g = play(order, (i) => i !== 1); // se pierde el segundo fragmento (爸) de la 1.ª pasada
  assert.equal(isComplete(g), true);
  assert.equal(g.charges > 0, true);
  assert.equal(g.results[1], false);
  assert.equal(g.results[7], true, "爸 se recupera en la 2.ª pasada");
  assert.equal(g.index, 7, "termina al recuperar el último pendiente");
});

test("la revancha abre con lo que no se recuperó y después una pasada completa", () => {
  const order = [...FAMILIA, ...FAMILIA];
  const g = play(order, (i) => i < 2 || i === 2 ? i !== 1 : false); // solo 妈 y 奶 se recuperan; 爸 se pierde; luego todo falla
  const re = rematchOrder(g, lcg(5));
  const pending = ["爸", "孩", "哥", "姐"];
  assert.deepEqual(re.slice(0, pending.length).map((i) => i.hanzi), pending);
  assert.equal(re.length, pending.length + 6);
  assert.equal(new Set(re.slice(pending.length)).size, 6);
  assert.ok(re.every((it, i) => i === 0 || it !== re[i - 1]));
});

test("el episodio de Familia da seis fragmentos con los cuatro tonos y su significado en borrador", async () => {
  const { EPISODE_FAMILIA, episodeItems, episodeMessage } = await import("../../src/lib/radio-episodes.ts");
  const chars = { 妈: { pinyin: ["mā"] }, 爸: { pinyin: ["bà"] }, 奶: { pinyin: ["nǎi"] }, 孩: { pinyin: ["hái"] }, 哥: { pinyin: ["gē"] }, 姐: { pinyin: ["jiě"] } };
  const items = episodeItems(EPISODE_FAMILIA, chars);
  assert.deepEqual(items.map((i) => i.hanzi), ["妈", "爸", "奶", "孩", "哥", "姐"]);
  assert.deepEqual(items.map((i) => i.tone), [1, 4, 3, 2, 1, 3]);
  assert.ok(items.every((i) => i.meaning));
  assert.equal(episodeItems(EPISODE_FAMILIA, { 妈: { pinyin: ["mā"] } }).length, 1);

  // Cada palabra de la grabación se destapa con un carácter del propio episodio.
  const message = episodeMessage(EPISODE_FAMILIA);
  assert.equal(message.length, 6);
  assert.deepEqual(message.map((w) => w.fragment), items.map((i) => i.hanzi));
  assert.ok(message.every((w) => w.hanzi.includes(w.fragment)), "la palabra contiene el carácter que la destapa");
  assert.equal(messageView(message, new Set()).replace(/[，▒]/g, ""), "");
});
