// Cuántas palabras de cada nivel HSK se quedan sin pregunta en «Frases» y «Teclear» de Practicar, con las
// frases de la base. Una palabra sin pregunta no avanza y volvería en cada práctica. Solo lee.
// Uso: node --experimental-strip-types --env-file=.env.local scripts/medir-ejercicios-frases.mjs
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { buildQuestionsFor as listenFor } from "../src/lib/listen-sentence.ts";
import { seededRng } from "../src/lib/pairing.ts";
import { buildEntries, entriesOfLesson } from "../src/lib/practice-sentences.ts";
import { buildQuestionsFor as typeFor, indexSyllables } from "../src/lib/type-word.ts";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
async function all(table, columns, order, filter = (q) => q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = filter(db.from(table).select(columns));
    for (const o of order) q = q.order(o);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
const [levels, words, sentences] = await Promise.all([
  all("word_levels", "sense_id, level", ["level", "source_order"], (q) => q.eq("standard", "hsk-3.0").not("sense_id", "is", null)),
  all("words", "id, hanzi, senses(id, meaning_es, pinyin)", ["id"]),
  all("sentences", "id, sense_id, zh, pinyin, translation_es", ["id"]),
]);
const lexicon = new Set(words.map((w) => w.hanzi));
const senses = new Map(words.flatMap((w) => w.senses.map((s) => [s.id, { hanzi: w.hanzi, ...s }])));
const bySense = Map.groupBy(sentences, (s) => s.sense_id);

const json = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const sources = [1, 2, 3].map((level) => ({ level, words: json(`contenido/hsk3-level${level}.json`).words, meanings: json(`contenido/significados-hsk${level}-sin-curar.json`).meanings, examples: json(`contenido/ejemplos-hsk${level}-curados-codex.json`).examples }));
const pool = buildEntries(sources);
const index = indexSyllables(sources.flatMap((s) => s.words.flatMap((w) => [...w.hanzi])), json("data/characters.json"));

for (const level of [...new Set(levels.map((r) => r.level))]) {
  const items = levels.filter((r) => r.level === level && senses.has(r.sense_id)).map(({ sense_id }) => {
    const s = senses.get(sense_id);
    const list = (bySense.get(sense_id) ?? []).map((t) => ({ zh: t.zh, pinyin: t.pinyin, es: t.translation_es, en: "" }));
    return { senseId: sense_id, senseIndex: 0, characters: [], word: { hanzi: s.hanzi, hsk: level, senses: [{ pinyin: s.pinyin, category: "", meaning: { es: s.meaning_es, en: "" }, sentences: list }] } };
  });
  // De 10 en 10, como una práctica: así también se ven las que caen por repetir frase en la tanda.
  const batches = Array.from({ length: Math.ceil(items.length / 10) }, (_, i) => entriesOfLesson({ items: items.slice(i * 10, i * 10 + 10) }, lexicon));
  const entries = batches.flat();
  const heard = new Set(), typed = new Set();
  let easy = 0;
  const listenTime = process.hrtime.bigint();
  const sample = batches.slice(0, 60);
  for (const [i, b] of sample.entries()) {
    const extended = [...pool, ...b.flat()];
    for (const q of listenFor(b, extended, seededRng(i))) {
      heard.add(q.card.id);
      if (q.card.tiles.length < 4) easy++;
    }
  }
  const ms = Number(process.hrtime.bigint() - listenTime) / 1e6 / sample.length;
  for (const [i, b] of batches.entries()) for (const q of typeFor(b, index, seededRng(i))) typed.add(q.card.id);
  const noSentences = items.filter((_, i) => !entries[i].length);
  const sampled = items.slice(0, sample.length * 10);
  const missing = (list, set) => list.filter((it, i) => entries[i].length && !set.has(it.senseId)).map((it) => `${it.word.hanzi} ${it.word.senses[0].pinyin}`);
  const a = missing(sampled, heard), b = missing(items, typed);
  console.log(`HSK ${level}: ${items.length} palabras, ${noSentences.length} sin frases${noSentences.length ? ` (${noSentences.slice(0, 5).map((i) => i.word.hanzi).join(" ")})` : ""} · Frases: ${a.length}/${sampled.length} sin pregunta, ${easy} con frase corta, ${ms.toFixed(0)} ms por tanda · Teclear: ${b.length} sin pregunta`);
  if (a.length) console.log("   Frases:", a.slice(0, 12).join(", "));
  if (b.length) console.log("   Teclear:", b.slice(0, 25).join(", "));
}
