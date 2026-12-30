import assert from "node:assert/strict";
import { test } from "node:test";
import { splitHanzi } from "../../src/lib/split-hanzi.ts";

test("separa los hanzi del español", () => {
  assert.deepEqual(splitHanzi("Di 朋友们好！ y ya"), [{ text: "Di ", zh: false }, { text: "朋友们好！", zh: true }, { text: " y ya", zh: false }]);
  assert.equal(splitHanzi("a，b 你").map((p) => p.text).join(""), "a，b 你");
});
