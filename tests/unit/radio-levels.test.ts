import assert from "node:assert/strict";
import { test } from "node:test";
import characters from "../../data/characters.json" with { type: "json" };
import { EPISODE_FAMILIA, episodeItems, episodeMessage } from "../../src/lib/radio-episodes.ts";
import { RADIO_LEVELS, isUnlocked, levelItems, levelMessage, nextLevel, passedCount, radioLevel, sealEarned, starsFor, totalStars } from "../../src/lib/radio-levels.ts";
import { hit, miss, newGame } from "../../src/lib/tone-radio.ts";

const items = episodeItems(EPISODE_FAMILIA, characters as Record<string, { pinyin: string[] }>);

test("los nueve niveles existen, en orden, y cada uno tiene fragmentos que jugar", () => {
  assert.deepEqual(RADIO_LEVELS.map((l) => l.n), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const l of RADIO_LEVELS) assert.ok(levelItems(l, items).length >= 3, `nivel ${l.n} con pocos fragmentos`);
});

test("los niveles con tonos propios solo traen esos tonos", () => {
  assert.ok(levelItems(radioLevel(1)!, items).every((i) => i.tone === 1 || i.tone === 4));
  assert.ok(levelItems(radioLevel(7)!, items).every((i) => i.tone === 2 || i.tone === 3));
  assert.equal(levelItems(radioLevel(5)!, items).length, items.length);
});

test("la grabación de un nivel solo trae palabras que sus fragmentos pueden destapar", () => {
  const l1 = levelItems(radioLevel(1)!, items);
  const msg = levelMessage(episodeMessage(EPISODE_FAMILIA), l1);
  assert.ok(msg.length > 0 && msg.length < EPISODE_FAMILIA.length);
  assert.ok(msg.every((w) => l1.some((i) => i.hanzi === w.fragment)));
});

test("la dificultad no baja: más estática o menos cargas, nunca menos de lo anterior sin ganar otra cosa", () => {
  assert.equal(radioLevel(1)!.showChar, true);
  assert.equal(radioLevel(4)!.showChar, false);
  assert.equal(radioLevel(8)!.charges, 1);
  assert.equal(radioLevel(10), null);
});

const play = (order: typeof items, outcomes: ("hit" | "lost")[]) => {
  let g = newGame(order);
  outcomes.forEach((o, i) => {
    g = { ...g, index: i };
    g = o === "hit" ? hit(g).game : miss({ ...g, attempt: 1 }, false).game;
  });
  return g;
};

test("estrellas: 3 sin fallos, 2 completa con fallos, 1 la mitad, 0 menos", () => {
  const three = items.slice(0, 3);
  const order = [...three, ...three];
  assert.equal(starsFor(play(order, ["hit", "hit", "hit"])), 3);
  assert.equal(starsFor(play(order, ["lost", "hit", "hit", "hit"])), 2);
  assert.equal(starsFor(play(order, ["hit", "hit", "lost"])), 1); // 2 de 3
});

test("estrellas: la mitad de los caracteres da 1 y menos da 0", () => {
  const four = items.slice(0, 4);
  assert.equal(starsFor(play(four, ["hit", "hit", "lost", "lost"])), 1);
  assert.equal(starsFor(play(four, ["hit", "lost", "lost"])), 0);
  assert.equal(starsFor(newGame([])), 0);
});

test("desbloqueo: 1 estrella abre el siguiente; el 1 siempre está abierto", () => {
  const stars = new Map([[1, 3], [2, 1], [3, 0]]);
  assert.equal(isUnlocked(1, new Map()), true);
  assert.equal(isUnlocked(3, stars), true);
  assert.equal(isUnlocked(4, stars), false);
  assert.equal(isUnlocked(2, new Map([[1, 0]])), false);
});

test("sello, recuentos y siguiente nivel", () => {
  const all = new Map(RADIO_LEVELS.map((l) => [l.n, 1]));
  assert.equal(sealEarned(all), true);
  assert.equal(sealEarned(new Map([...all, [9, 0]])), false);
  const some = new Map([[1, 3], [2, 2], [3, 1]]);
  assert.equal(passedCount(some), 3);
  assert.equal(totalStars(some), 6);
  assert.equal(nextLevel(some), 4);
  assert.equal(nextLevel(new Map()), 1);
  assert.equal(nextLevel(new Map(RADIO_LEVELS.map((l) => [l.n, 3]))), null);
  assert.equal(nextLevel(all), 1); // todo pasado: queda mejorar estrellas
});
