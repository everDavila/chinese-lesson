import assert from "node:assert/strict";
import { test } from "node:test";
import { ALIKE, inkParts, likeness, soundHelp, soundParts } from "../../src/lib/sound-likeness.ts";

const ink = (a: string, b?: string) => inkParts(a, b).map((p) => (p.ink ? `[${p.text}]` : p.text)).join("");
const help = (a: string, b: string) => soundHelp(a, b).map((p) => p.text).join("");

test("los finales se comparan como suenan, no como se escriben", () => {
  assert.notEqual(soundParts("sì")[1], soundParts("nǐ")[1]);
  assert.equal(soundParts("qù")[1], soundParts("nǚ")[1]);
  assert.notEqual(soundParts("shū")[1], soundParts("yú")[1]);
  assert.equal(soundParts("yǒu")[1], soundParts("jiǔ")[1]);
  assert.equal(soundParts("wǎn")[1], soundParts("duǎn")[1]);
});

test("suenan parecido: 词典/字典, 迟到/知道, 信/姓; no: 词典/铅笔, 四/五, 爱/二", () => {
  for (const [a, b] of [["cídiǎn", "zìdiǎn"], ["chídào", "zhīdào"], ["xìn", "xìng"], ["liáo", "niǎo"], ["bàozhǐ", "bāozi"]]) assert.ok(likeness(a, b) >= ALIKE, `${a} ${b}`);
  for (const [a, b] of [["cídiǎn", "qiānbǐ"], ["sì", "wǔ"], ["ài", "èr"], ["sì", "sìshí"], ["", "sì"]]) assert.ok(likeness(a, b) < ALIKE, `${a} ${b}`);
  assert.ok(likeness("sì", "shì") > likeness("sì", "suì"));
});

test("en tinta solo lo que cambia", () => {
  assert.equal(ink("sì", "shì"), "[s]ì");
  assert.equal(ink("shì", "sì"), "[sh]ì");
  assert.equal(ink("xìn", "xìng"), "x[ìn]");
  assert.equal(ink("cídiǎn", "zìdiǎn"), "[cí]diǎn");
  assert.equal(ink("mǎi", "mài"), "m[ǎ]i");
  assert.equal(ink("ma", "mā"), "m[a]");
  assert.equal(ink("bù hǎoyìsi", "bú kèqi"), "[bù hǎoyìsi]");
  assert.equal(ink("zuò fàn", "zǎofàn"), "z[uò] fàn");
  assert.equal(ink("sì"), "[sì]");
});

test("la frase del fallo dice qué cambia", () => {
  assert.equal(help("sì", "shì"), "Cambia el comienzo: s- y sh-.");
  assert.equal(help("cídiǎn", "zìdiǎn"), "Cambia el comienzo: c- y z-; también el tono.");
  assert.equal(help("xìn", "xìng"), "Cambia el final: -in y -ing.");
  assert.equal(help("mǎi", "mài"), "Cambia el tono: mǎi y mài.");
  assert.equal(help("ài", "tài"), "Cambia el comienzo: ài y tài.");
  assert.equal(help("bàozhǐ", "bāozi"), "Compáralas: bàozhǐ y bāozi.");
  // La u de yú es ü: no cambia solo el comienzo.
  assert.equal(help("shū", "yú"), "Compáralas: shū y yú.");
  assert.equal(help("sì", "sìshí"), "Sonó una sílaba; la tuya tiene dos.");
  assert.equal(help("bù hǎoyìsi", "méi yìsi"), "Sonaron cuatro sílabas; la tuya tiene tres.");
});
