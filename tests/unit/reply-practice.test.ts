import assert from "node:assert/strict";
import { test } from "node:test";
import { replyItem, type Dialogue } from "../../src/lib/dialogue.ts";
import { seededRng } from "../../src/lib/pairing.ts";
import { pickDialogues, replyLevels, reviewedDialogues, shuffleReplies } from "../../src/lib/reply-practice.ts";

const line = (zh: string) => ({ pieces: [zh], pinyin: [""], glosses: [""], es: zh });
const dialogue = (id: string, level = 1, status = "reviewed"): Dialogue => ({
  id, level, status,
  turns: [0, 1].map((n) => ({ ask: line(`${id}${n}`), options: ["a", "b", "c"].map((o) => ({ line: line(o), why: o })), answer: 1 })),
});
const did = (id: string, hits: [boolean, boolean], at: string) => hits.map((hit, n) => ({ item: replyItem(id, n), hit, at }));

test("«Responde»: en Practicar solo salen conversaciones revisadas", () => {
  const all = [dialogue("a"), dialogue("b", 1, "draft"), dialogue("c", 3)];
  assert.deepEqual(reviewedDialogues(all).map((d) => d.id), ["a", "c"]);
  assert.deepEqual(replyLevels(all), [{ level: 1, count: 1 }, { level: 3, count: 1 }]);
  assert.deepEqual(replyLevels([dialogue("b", 1, "draft")]), []);
});

test("«Responde»: primero las que faltan, luego las falladas y al final las que salieron, de la más antigua a la más nueva", () => {
  const pool = ["bien-nueva", "bien-vieja", "fallada", "a-medias", "nunca"].map((id) => dialogue(id));
  const past = [
    ...did("bien-nueva", [true, true], "2026-12-27"),
    ...did("bien-vieja", [true, true], "2026-12-20"),
    ...did("fallada", [true, false], "2026-12-27"),
    did("a-medias", [true, true], "2026-12-26")[0],
  ];
  assert.deepEqual(pickDialogues(pool, past, 5).map((d) => d.id), ["nunca", "a-medias", "fallada", "bien-vieja", "bien-nueva"]);
  // Cuenta la última respuesta: acertarla después la saca de las falladas.
  assert.equal(pickDialogues(pool, [...past, ...did("fallada", [true, true], "2026-12-28")], 5).at(-1)?.id, "fallada");
  assert.equal(pickDialogues(pool, [], 4).length, 4);
});

test("«Responde»: al barajar, la correcta sigue siendo la misma", () => {
  for (let seed = 0; seed < 20; seed++) {
    for (const t of shuffleReplies(dialogue("a"), seededRng(seed)).turns) {
      assert.equal(t.options[t.answer].why, "b");
      assert.deepEqual(t.options.map((o) => o.why).sort(), ["a", "b", "c"]);
    }
  }
});
