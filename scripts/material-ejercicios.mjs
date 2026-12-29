// Cuenta las frases HSK 1-3 que sirven para los ejercicios propuestos en BRIEF-EJERCICIOS-NUEVOS.md
// (frase con audio, preguntas, frases que se dejan partir en palabras). Solo lee.
// Uso: node --experimental-strip-types --env-file=.env.local scripts/material-ejercicios.mjs [salida.json]
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { segment } from "../src/lib/order.ts";
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
async function all(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
const levels = await all(() => db.from("word_levels").select("sense_id, level").eq("standard", "hsk-3.0").lte("level", 3).not("sense_id", "is", null).order("level").order("source_order"));
const level = new Map(levels.map((r) => [r.sense_id, r.level]));
const words = await all(() => db.from("words").select("id, hanzi, senses(id, meaning_es, pinyin)").order("id"));
const lexicon = new Set(words.map((w) => w.hanzi));
const sense = new Map(words.flatMap((w) => w.senses.map((s) => [s.id, { hanzi: w.hanzi, pinyin: s.pinyin, es: s.meaning_es }])));
const sentences = await all(() => db.from("sentences").select("id, sense_id, zh, pinyin, translation_es, status").order("id"));
const audio = new Set((await all(() => db.from("audios_voz").select("texto, voz").eq("voz", "zh-CN-XiaoxiaoNeural").order("texto_hash"))).map((a) => a.texto));
const rows = [...new Map(sentences.filter((s) => level.has(s.sense_id)).map((s) => [s.zh, s])).values()].map((s) => {
  const seg = segment(s.zh, s.pinyin, lexicon);
  return { zh: s.zh, pinyin: s.pinyin, es: s.translation_es, status: s.status, level: level.get(s.sense_id), word: sense.get(s.sense_id), audio: audio.has(s.zh), tiles: seg?.tiles.map((t) => t.zh) ?? null };
});
const count = (f) => { const by = { 1: 0, 2: 0, 3: 0 }; for (const r of rows) if (f(r)) by[r.level]++; return { ...by, total: by[1] + by[2] + by[3] }; };
console.log({
  frasesDistintas: count(() => true),
  conAudio: count((r) => r.audio),
  conAudioYTraduccion: count((r) => r.audio && r.es),
  preguntasConAudio: count((r) => r.audio && /[？?]/.test(r.zh)),
  partiblesEn3oMas: count((r) => r.tiles && r.tiles.length >= 3),
  contienenSuPalabra: count((r) => r.zh.includes(r.word.hanzi)),
  revisadas: count((r) => r.status !== "unreviewed"),
});
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(rows, null, 1));
