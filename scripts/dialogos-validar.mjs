// Valida los diálogos de «Responde» (BRIEF-RESPONDE.md): nivel y pinyin de cada palabra, tres respuestas distintas, que
// cada falsa explique por qué no y que la correcta no se delate por su posición.
// Uso: node scripts/dialogos-validar.mjs [archivo.json]. No dice si suena natural ni si otra respuesta también vale: eso lo dice una persona.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkWords } from "./lecturas-validar.mjs";

export function validateDialogues({ dialogues }) {
  const errors = [];
  const warnings = [];
  const seen = new Set();
  const positions = new Map();
  for (const d of dialogues) {
    const err = (m) => errors.push(`${d.id}: ${m}`);
    if (seen.has(d.id)) err("id repetido");
    seen.add(d.id);
    for (const line of [d.ask, ...d.options.map((o) => o.line)]) checkWords(line, d.level, { err, warn: (m) => warnings.push(`${d.id}: ${m}`) });
    if (d.options.length !== 3 || new Set(d.options.map((o) => o.line.pieces.join(""))).size !== 3) err("deben ser tres respuestas distintas");
    if (!d.options[d.answer]) err("respuesta fuera de las opciones");
    if (d.options.some((o) => !o.why)) err("falta un porqué");
    positions.set(d.level, new Set([...(positions.get(d.level) ?? []), d.answer]));
  }
  for (const [level, used] of positions) if (used.size < 3) errors.push(`HSK ${level}: las respuestas correctas no están repartidas`);
  return { errors, warnings };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const data = JSON.parse(readFileSync(process.argv[2] ?? join(root, "contenido/dialogos/muestra.json"), "utf8"));
  const { errors, warnings } = validateDialogues(data);
  for (const w of warnings) console.log(`  aviso ${w}`);
  for (const e of errors) console.log(`✗ ${e}`);
  console.log(`${data.dialogues.length} diálogos · ${errors.length ? `${errors.length} errores` : "Sin errores"}`);
  process.exitCode = errors.length ? 1 : 0;
}
