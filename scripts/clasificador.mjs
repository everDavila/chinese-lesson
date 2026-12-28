// «Clasificador» en vez de «palabra de medida» en todo el contenido (Ever, 2026-12-28).
// Uso: node scripts/clasificador.mjs                                              cambia los archivos del repositorio
//      node --env-file=.env.dev.local scripts/clasificador.mjs --base [--aplicar]  mira (o cambia) la base de ese entorno
// En la base no toca lo que la profesora ya revisó sin decirlo: lo cuenta aparte. Repetirlo no cambia nada.
// Las concordancias sueltas («es la más general») y la etiqueta «Medida» de «Descompón» se corrigieron a mano.
// No toca `sourceMeaningEs` (lo que decía la fuente) ni contenido/borradores (historial de correcciones).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const TERM = /(?:\b(de la|a la|la|una) )?\bpalabra(s?) de medida\b/gi;
const ARTICLE = { "de la": "del", "a la": "al", la: "el", una: "un" };
const upperLike = (model, text) => (model[0] === model[0].toUpperCase() ? text[0].toUpperCase() + text.slice(1) : text);
export const toClasificador = (text) => text.replace(TERM, (all, article, plural) => upperLike(all, `${article ? `${ARTICLE[article.toLowerCase()]} ` : ""}clasificador${plural ? "es" : ""}`));

const args = process.argv.slice(2);
if (!args.includes("--base")) {
  const files = readdirSync("contenido", { recursive: true }).map((f) => path.join("contenido", f))
    .filter((f) => /\.(json|md|csv)$/.test(f) && !f.includes("borradores")).concat("src/lib/grammar-points.ts", "scripts/gramatica-validar.mjs");
  let total = 0;
  for (const file of files) {
    const before = readFileSync(file, "utf8");
    const after = before.split("\n").map((line) => (line.includes('"sourceMeaningEs"') ? line : toClasificador(line))).join("\n");
    if (after === before) continue;
    const lines = after.split("\n");
    const n = before.split("\n").filter((l, i) => l !== lines[i]).length;
    total += n;
    console.log(`${String(n).padStart(4)}  ${file}`);
    writeFileSync(file, after);
  }
  console.log(`${total} líneas cambiadas`);
} else {
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const apply = args.includes("--aplicar");
  let failed = 0;
  for (const [table, column, status] of [["senses", "meaning_es", "status"], ["senses", "nuance_es", "status"], ["words", "cultural_note_es", null]]) {
    const { data, error } = await db.from(table).select(["id", column, status].filter(Boolean).join(",")).ilike(column, "%de medida%").limit(1000);
    if (error) { console.log(`${table}.${column}: ${error.message}`); failed++; continue; }
    const rows = data.map((r) => ({ ...r, next: toClasificador(r[column]) })).filter((r) => r.next !== r[column]);
    const by = Object.groupBy(rows, (r) => (status ? r[status] : "—"));
    console.log(`${table}.${column}: ${rows.length} (${Object.entries(by).map(([k, v]) => `${k} ${v.length}`).join(", ")})`);
    for (const r of rows.slice(0, 3)) console.log(`    «${r[column]}» → «${r.next}»`);
    if (!apply) continue;
    for (const r of rows) {
      // Solo si nadie lo cambió entre la lectura y la escritura.
      const { error: e } = await db.from(table).update({ [column]: r.next }).eq("id", r.id).eq(column, r[column]);
      if (e) { console.log(`    ${r.id}: ${e.message}`); failed++; }
    }
  }
  console.log(apply ? "Aplicado" : "Solo lectura: agrega --aplicar para escribir");
  process.exitCode = failed ? 1 : 0;
}
