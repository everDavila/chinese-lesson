import assert from "node:assert/strict";
import { test } from "node:test";
import { assembleChars, buildRound, buildTray, DISTRACTORS, gradeSlots, layoutOf, place, solved, type RawEntry } from "../../src/lib/assemble.ts";

const entry = (decomposition: string, comps: [string, string, string?][], pinyin = ["qǐng"]): RawEntry => ({
  pinyin,
  decomposition,
  components: comps.map(([char, role, py]) => ({ char, role, pinyin: py ?? null })),
});

const DATA: Record<string, RawEntry> = {
  请: entry("⿰讠青", [["讠", "semantic"], ["青", "phonetic", "qīng"]]),
  明: entry("⿰日月", [["日", "semantic", "rì"], ["月", "other", "yuè"]], ["míng"]),
  吃: entry("⿰口乞", [["口", "semantic"], ["乞", "phonetic"]], ["chī"]),
  爸: entry("⿱父巴", [["父", "semantic", "fù"], ["巴", "phonetic", "bā"]], ["bà"]),
  回: entry("⿴囗口", [["囗", "other"], ["口", "other"]], ["huí"]), // encierro: no se arma
  国: entry("⿴囗玉", [["囗", "other"], ["玉", "other"]], ["guó"]),
  家: entry("⿱宀豕", [["宀", "semantic"], ["豕", "other"]], ["jiā"]),
  坏: entry("⿰土？", [["土", "semantic"], ["？", "other"]], ["huài"]), // incompleta
  想: entry("⿱⿱木目心", [["⿱木目", "other"], ["心", "semantic"]], ["xiǎng"]), // pieza anidada
  一: entry("一", [["一", "other"]], ["yī"]), // sin estructura
};
const meaning = (c: string) => ({ 请: "pedir" })[c];
const pieceMeaning = (c: string) => ({ 讠: "palabra", 口: "boca" })[c];

test("la disposición sale del operador de la descomposición", () => {
  assert.equal(layoutOf("⿰讠青"), "lr");
  assert.equal(layoutOf("⿱宀豕"), "tb");
  assert.equal(layoutOf("⿴囗口"), null);
  assert.equal(layoutOf("一"), null);
});

test("solo se arman los caracteres claros: dos piezas sueltas, ⿰ o ⿱, completos", () => {
  const chars = assembleChars(DATA, Object.keys(DATA), meaning, pieceMeaning);
  assert.deepEqual(chars.map((c) => c.char).sort(), ["吃", "家", "明", "爸", "请"].sort());
  const qing = chars.find((c) => c.char === "请")!;
  assert.equal(qing.layout, "lr");
  assert.equal(qing.meaning, "pedir");
  assert.deepEqual(qing.parts.map((p) => [p.char, p.role, p.meaning]), [["讠", "semantic", "palabra"], ["青", "phonetic", undefined]]);
  assert.equal("meaning" in chars.find((c) => c.char === "明")!, false); // sin significado, no se inventa
});

test("un carácter sin datos se ignora", () => {
  assert.deepEqual(assembleChars(DATA, ["龘"], meaning, pieceMeaning), []);
});

test("la bandeja trae las dos piezas y relleno ajeno, sin repetir", () => {
  const [target] = assembleChars(DATA, ["请"], meaning, pieceMeaning);
  const pool = ["讠", "青", "口", "木", "日", "女", "土", "请"];
  const tray = buildTray(target, pool, Math.random);
  assert.equal(tray.length, 2 + DISTRACTORS);
  assert.equal(new Set(tray).size, tray.length);
  assert.ok(tray.includes("讠") && tray.includes("青"));
  assert.ok(!tray.includes("请")); // el propio carácter no es relleno
});

test("si hay pocas fichas de relleno, la bandeja es más corta pero válida", () => {
  const [target] = assembleChars(DATA, ["请"], meaning, pieceMeaning);
  const tray = buildTray(target, ["讠", "青", "口"], Math.random);
  assert.deepEqual([...tray].sort(), ["口", "讠", "青"].sort());
});

test("la ronda no repite ni pide de más", () => {
  const all = assembleChars(DATA, Object.keys(DATA), meaning, pieceMeaning);
  assert.equal(buildRound(all, 3, Math.random).length, 3);
  assert.equal(buildRound(all, 99, Math.random).length, all.length);
  assert.equal(new Set(buildRound(all, 99, Math.random).map((c) => c.char)).size, all.length);
});

test("colocar y corregir", () => {
  const [target] = assembleChars(DATA, ["请"], meaning, pieceMeaning);
  let slots: (string | null)[] = [null, null];
  slots = place(slots, "青"); // al primer hueco libre
  assert.deepEqual(slots, ["青", null]);
  assert.deepEqual(gradeSlots(target, slots), ["wrong", "empty"]);
  slots = place(slots, "青", 1); // no se duplica
  assert.deepEqual(slots, ["青", null]);
  slots = place(slots, "讠", 0); // el hueco 0 está ocupado: va al libre
  assert.deepEqual(slots, ["青", "讠"]);
  assert.equal(solved(gradeSlots(target, slots)), false);
  assert.equal(solved(gradeSlots(target, ["讠", "青"])), true);
  assert.deepEqual(place(["讠", "青"], "口"), ["讠", "青"]); // sin huecos no cambia nada
});
