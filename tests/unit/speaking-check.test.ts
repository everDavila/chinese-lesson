import assert from "node:assert/strict";
import { test } from "node:test";
import {
  advance,
  attempt,
  current,
  downsample,
  encodeWav,
  giveUp,
  hasVoice,
  newSession,
  matchHeard,
  parseAssessment,
  parseRecognition,
  passes,
  SPEAK_ITEMS,
  trimSilence,
  padWav,
  type Assessment,
} from "../../src/lib/speaking-check.ts";

const items = SPEAK_ITEMS.slice(0, 3);

test("las 10 palabras del piloto son distintas y traen pinyin y significado", () => {
  assert.equal(SPEAK_ITEMS.length, 10);
  assert.equal(new Set(SPEAK_ITEMS.map((i) => i.hanzi)).size, 10);
  assert.ok(SPEAK_ITEMS.every((i) => i.pinyin && i.meaning));
});

test("acierto a la primera: pasa a la siguiente y no vuelve", () => {
  const r = attempt(newSession(items), true);
  assert.equal(r.outcome, "pass");
  assert.equal(r.session.failed.length, 0);
  assert.equal(current(advance(r.session))?.hanzi, items[1].hanzi);
});

test("dos fallos revelan y la tarjeta vuelve en la ronda siguiente", () => {
  let s = newSession(items);
  const a = attempt(s, false);
  assert.equal(a.outcome, "retry");
  const b = attempt(a.session, false);
  assert.equal(b.outcome, "reveal");
  s = b.session;
  s = advance(attempt(advance(s), true).session);
  s = advance(attempt(s, true).session);
  assert.equal(s.round, 2);
  assert.deepEqual(s.queue.map((i) => i.hanzi), [items[0].hanzi]);
  assert.equal(s.attempts, 0);
  s = advance(attempt(s, true).session);
  assert.equal(s.done, true);
  assert.equal(s.passed.filter((p) => p.round === 1).length, 2);
});

test("«No sé» revela sin gastar intentos y la manda a la ronda siguiente", () => {
  const s = giveUp(newSession(items));
  assert.equal(s.attempts, 0);
  assert.deepEqual(s.failed.map((i) => i.hanzi), [items[0].hanzi]);
});

test("sesión vacía termina de entrada", () => {
  assert.equal(newSession([]).done, true);
});

const ok = (words: { accuracy: number; errorType?: string }[]): Assessment => ({
  status: "ok",
  heard: "",
  pron: 0,
  accuracy: 0,
  fluency: 0,
  completeness: 0,
  words: words.map((w, i) => ({ word: String(i), accuracy: w.accuracy, errorType: w.errorType ?? "None", syllables: [], phonemes: [] })),
});

test("acierto: todas las palabras sin error y sobre el umbral; las inserciones no cuentan", () => {
  assert.equal(passes(ok([{ accuracy: 90 }, { accuracy: 80 }]), 75), true);
  assert.equal(passes(ok([{ accuracy: 90 }, { accuracy: 70 }]), 75), false);
  assert.equal(passes(ok([{ accuracy: 95, errorType: "Mispronunciation" }]), 75), false);
  assert.equal(passes(ok([{ accuracy: 0, errorType: "Omission" }]), 75), false);
  assert.equal(passes(ok([{ accuracy: 90 }, { accuracy: 10, errorType: "Insertion" }]), 75), true);
  assert.equal(passes(ok([]), 75), false);
  assert.equal(passes({ status: "silence" }, 75), false);
});

test("lee la respuesta de Azure con puntajes anidados", () => {
  const a = parseAssessment({
    RecognitionStatus: "Success",
    DisplayText: "卖。",
    NBest: [
      {
        Display: "卖。",
        PronunciationAssessment: { AccuracyScore: 40, FluencyScore: 100, CompletenessScore: 100, PronScore: 55 },
        Words: [
          {
            Word: "买",
            PronunciationAssessment: { AccuracyScore: 40, ErrorType: "Mispronunciation" },
            Syllables: [{ Syllable: "mai3", PronunciationAssessment: { AccuracyScore: 40 } }],
            Phonemes: [{ Phoneme: "m", PronunciationAssessment: { AccuracyScore: 98 } }],
          },
        ],
      },
    ],
  });
  assert.equal(a.status, "ok");
  if (a.status !== "ok") return;
  assert.equal(a.heard, "卖。");
  assert.equal(a.pron, 55);
  assert.deepEqual(a.words[0], { word: "买", accuracy: 40, errorType: "Mispronunciation", syllables: [{ syllable: "mai3", accuracy: 40 }], phonemes: [{ phoneme: "m", accuracy: 98 }] });
});

test("lee puntajes sueltos y trata el silencio y los errores aparte", () => {
  const a = parseAssessment({ RecognitionStatus: "Success", NBest: [{ Display: "书", AccuracyScore: 88, PronScore: 90, Words: [{ Word: "书", AccuracyScore: 88 }] }] });
  assert.equal(a.status === "ok" && a.words[0].errorType, "None");
  assert.equal(a.status === "ok" && a.accuracy, 88);
  assert.deepEqual(parseAssessment({ RecognitionStatus: "NoMatch" }), { status: "silence" });
  assert.deepEqual(parseAssessment({ RecognitionStatus: "InitialSilenceTimeout" }), { status: "silence" });
  assert.equal(parseAssessment({ RecognitionStatus: "Error" }).status, "error");
  assert.equal(parseAssessment(null).status, "error");
});

test("WAV: cabecera de 44 bytes, PCM 16 bits mono", () => {
  const wav = encodeWav(new Float32Array([0, 1, -1]), 16000);
  assert.equal(wav.length, 44 + 6);
  const v = new DataView(wav.buffer);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), "RIFF");
  assert.equal(v.getUint32(24, true), 16000);
  assert.equal(v.getInt16(46, true), 0x7fff);
  assert.equal(v.getInt16(48, true), -0x8000);
});

test("downsample de 48 kHz a 16 kHz deja un tercio de muestras", () => {
  assert.equal(downsample(new Float32Array(4800), 48000).length, 1600);
  const same = new Float32Array(10);
  assert.equal(downsample(same, 16000), same);
});

test("hasVoice distingue silencio de voz", () => {
  assert.equal(hasVoice(new Float32Array(16000)), false);
  const loud = new Float32Array(16000).map((_, i) => 0.3 * Math.sin(i / 5));
  assert.equal(hasVoice(loud), true);
});

const READINGS: Record<string, string[]> = { 买: ["mǎi"], 卖: ["mài"], 是: ["shì"], 事: ["shì"], 十: ["shí"], 谢: ["xiè"], 老: ["lǎo"], 师: ["shī"], 式: ["shì"], 朋: ["péng"], 友: ["yǒu"], 谁: ["shuí"] };
const readingsOf = (c: string) => READINGS[c] ?? [];

test("reconocimiento libre: el tono decide (卖 no vale por 买)", () => {
  assert.equal(matchHeard("买。", { hanzi: "买", pinyin: "mǎi" }, readingsOf).ok, true);
  assert.equal(matchHeard("卖。", { hanzi: "买", pinyin: "mǎi" }, readingsOf).ok, false);
  assert.equal(matchHeard("谁。", { hanzi: "水", pinyin: "shuǐ" }, readingsOf).ok, false);
});

test("reconocimiento libre: valen los homófonos y el tono neutro acepta cualquier tono", () => {
  assert.equal(matchHeard("事", { hanzi: "是", pinyin: "shì" }, readingsOf).ok, true);
  assert.equal(matchHeard("谢谢！", { hanzi: "谢谢", pinyin: "xièxie" }, readingsOf).ok, true);
  assert.equal(matchHeard("朋友", { hanzi: "朋友", pinyin: "péngyou" }, readingsOf).ok, true);
  assert.equal(matchHeard("老式", { hanzi: "老师", pinyin: "lǎoshī" }, readingsOf).ok, false);
});

test("reconocimiento libre: otra cantidad de caracteres no vale; el hanzi exacto siempre vale", () => {
  assert.equal(matchHeard("买买", { hanzi: "买", pinyin: "mǎi" }, readingsOf).ok, false);
  assert.equal(matchHeard("X。", { hanzi: "茶", pinyin: "chá" }, readingsOf).ok, false);
  assert.equal(matchHeard("茶", { hanzi: "茶", pinyin: "chá" }, () => []).ok, true);
});

test("parseRecognition: texto, silencio y solo puntuación", () => {
  assert.deepEqual(parseRecognition({ RecognitionStatus: "Success", DisplayText: "卖。", NBest: [{ Display: "卖。" }] }), { status: "ok", heard: "卖。" });
  assert.deepEqual(parseRecognition({ RecognitionStatus: "Success", DisplayText: "。" }), { status: "silence" });
  assert.deepEqual(parseRecognition({ RecognitionStatus: "NoMatch" }), { status: "silence" });
  assert.equal(parseRecognition({ RecognitionStatus: "Error" }).status, "error");
});

test("«casi»: misma sílaba con otro tono, pero no si la sílaba es otra", () => {
  const mai = matchHeard("卖", { hanzi: "买", pinyin: "mǎi" }, readingsOf);
  assert.deepEqual([mai.ok, mai.toneOnly], [false, true]);
  const si = matchHeard("十", { hanzi: "四", pinyin: "sì" }, readingsOf);
  assert.deepEqual([si.ok, si.toneOnly], [false, false]);
  const laoshi = matchHeard("老式", { hanzi: "老师", pinyin: "lǎoshī" }, readingsOf);
  assert.deepEqual([laoshi.ok, laoshi.toneOnly], [false, true]);
  assert.equal(matchHeard("买", { hanzi: "买", pinyin: "mǎi" }, readingsOf).toneOnly, false);
});

test("trimSilence deja 0,1 s antes y 0,3 s después (márgenes pedidos) de la voz, sin comerse una sílaba suave", () => {
  const r = 16000;
  const x = new Float32Array(r * 3); // 0,5 s silencio, 0,4 s fuerte, 0,2 s suave (tono neutro), resto silencio
  for (let i = 0.5 * r; i < 0.9 * r; i++) x[i] = 0.3 * Math.sin(i / 5);
  for (let i = 0.9 * r; i < 1.1 * r; i++) x[i] = 0.03 * Math.sin(i / 5);
  const t = trimSilence(x, r, 0.1, 0.3);
  assert.ok(Math.abs(t.length / r - (0.1 + 0.6 + 0.3)) < 0.03, `duración ${t.length / r}`);
  // Tras el recorte: fuerte de 0,1 a 0,5 s, suave (la sílaba en tono neutro) de 0,5 a 0,7 s.
  const soft = t.slice(0.55 * r, 0.65 * r);
  assert.ok(soft.some((v) => Math.abs(v) > 0.01) && soft.every((v) => Math.abs(v) <= 0.03 + 1e-6));
  assert.equal(trimSilence(new Float32Array(100), r).length, 100); // sin voz, no toca
});

test("padWav añade silencio y corrige la cabecera", () => {
  const wav = encodeWav(new Float32Array([0.5, -0.5]), 16000);
  const p = padWav(wav, 0.001, 0.002); // 16 y 32 muestras
  assert.equal(p.length, 44 + (16 + 2 + 32) * 2);
  const v = new DataView(p.buffer);
  assert.equal(v.getUint32(40, true), (16 + 2 + 32) * 2);
  assert.equal(v.getUint32(4, true), 36 + (16 + 2 + 32) * 2);
  assert.equal(v.getInt16(44, true), 0);
  assert.ok(v.getInt16(44 + 16 * 2, true) > 0);
  assert.equal(padWav(wav, 0, 0), wav);
});
