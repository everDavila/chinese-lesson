import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { strokeWay } from "../../src/lib/stroke-way.ts";

const way = (char: string, stroke: number) => strokeWay(JSON.parse(readFileSync(`public/hanzi-writer/${char}.json`, "utf8")).medians[stroke - 1]);

test("dice hacia dónde va un trazo simple", () => {
  assert.equal(way("十", 1), "va a la derecha");
  assert.equal(way("十", 2), "baja recto");
  assert.equal(way("友", 2), "baja a la izquierda");
  assert.equal(way("汉", 3), "sube a la derecha");
  assert.equal(way("笑", 7), "va a la izquierda");
});

test("la cola y la entrada del pincel no son tramos aparte", () => {
  assert.equal(way("八", 2), "baja a la derecha");
  assert.equal(way("心", 2), "baja a la derecha, con gancho");
});

test("cuenta los dobleces y el gancho", () => {
  assert.equal(way("水", 1), "baja recto, con gancho");
  assert.equal(way("水", 2), "va a la derecha y luego baja a la izquierda");
  assert.equal(way("月", 2), "va a la derecha y luego baja recto, con gancho");
  assert.equal(way("他", 5), "baja recto y luego va a la derecha, con gancho");
  assert.equal(way("话", 2), "va a la derecha y luego baja recto y sube a la derecha");
  assert.equal(way("家", 3), "va a la derecha, con gancho");
  assert.doesNotMatch(way("虽", 5), /gancho/);
  assert.match(way("奶", 4), /^dobla varias veces/);
});
