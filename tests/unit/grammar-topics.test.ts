import { test } from "node:test";
import assert from "node:assert/strict";
import { LEVELS, pointsOf, questionsOf, sentenceOf } from "../../src/lib/grammar-levels.ts";
import { EMPTY_SAVED, familiesOf, nextTopic, parseSaved, parseStep, stepHash, topicByKey, topicCard, topicsOf, type Progress } from "../../src/lib/grammar-topics.ts";

test("cada punto está en una familia y solo en una", () => {
  for (const level of LEVELS) {
    const ids = familiesOf(level).flatMap((f) => f.topics.map((t) => t.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.deepEqual([...ids].sort(), pointsOf(level).map((p) => p.id).sort());
  }
  // El mismo id en dos niveles son dos temas distintos.
  assert.notEqual(topicByKey("2:keneng")!.title, topicByKey("3:keneng")!.title);
});

test("la ficha de cada tema: ejemplo, error típico y ejercicios que no repiten lo que se acaba de leer", () => {
  for (const topic of LEVELS.flatMap((l) => topicsOf(l))) {
    const { example, error, questions, continues } = topicCard(topic);
    assert.ok(example?.es, topic.key);
    assert.ok(error.why && error.pieces[error.wrongAt], topic.key);
    assert.notEqual(error.pieces.join("") + error.end, error.right, topic.key);
    assert.ok(questions.length >= 8, `${topic.key}: ${questions.length}`);
    assert.ok(questions.every((q) => q.point.id === topic.id && q.level === topic.level));
    if (questions.length < questionsOf(topic.level, { point: topic.id }).length) assert.ok(questions.every((q) => sentenceOf(q.item) !== sentenceOf(example)), topic.key);
    if (continues) assert.ok(continues.level > topic.level, topic.key);
  }
  assert.equal(topicCard(topicByKey("2:bi")!).continues?.key, "3:bi-cantidad");
});

test("nextTopic: el primero sin practicar y, con todo hecho, el que peor salió", () => {
  const [a, b] = topicsOf(1);
  assert.deepEqual(nextTopic(1, {}), { topic: a, review: false });
  assert.equal(nextTopic(1, { [a.key]: [2, 10] }).topic.key, b.key);
  const all: Progress = Object.fromEntries(topicsOf(1).map((t, i) => [t.key, i === 4 ? [3, 10] : [9, 10]]));
  assert.deepEqual(nextTopic(1, all), { topic: topicsOf(1)[4], review: true });
});

test("parseSaved ignora lo que no entiende", () => {
  assert.equal(parseSaved(null), EMPTY_SAVED);
  assert.equal(parseSaved("{roto"), EMPTY_SAVED);
  assert.equal(parseSaved("7"), EMPTY_SAVED);
  assert.deepEqual(parseSaved(JSON.stringify({ level: 9, progress: null })), EMPTY_SAVED);
  const progress = { "2:bi": [8, 10], "2:no-existe": [1, 2], "1:ma": [11, 10], "1:dou": ["3", 4], "1:mei": 5, "1:v-bu-v": [0, 0] };
  assert.deepEqual(parseSaved(JSON.stringify({ level: 2, progress })), { level: 2, progress: { "2:bi": [8, 10] } });
});

test("stepHash y parseStep: ida y vuelta en los 60 temas; lo desconocido es la lista", () => {
  for (const topic of [...LEVELS.flatMap((l) => topicsOf(l)), null]) {
    for (const practicing of [true, false]) assert.deepEqual(parseStep(stepHash({ topic, practicing })), { topic, practicing });
  }
  for (const bad of ["", "#", "#9-bi", "#2-no-existe", "#2-no-existe/practica", "#main"]) assert.deepEqual(parseStep(bad), { topic: null, practicing: false });
});
