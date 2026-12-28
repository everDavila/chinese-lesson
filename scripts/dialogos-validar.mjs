// Valida los diálogos de «Responde» (BRIEF-RESPONDE.md): dos turnos, nivel y pinyin de cada palabra, tres respuestas distintas,
// que cada una explique por qué, que la correcta no se delate por su posición y que la pista sea la de su nivel.
// Uso: node scripts/dialogos-validar.mjs [archivo.json]. No dice si suena natural ni si otra respuesta también vale: eso lo dice una persona.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkWords } from "./lecturas-validar.mjs";

// Lo que se ve antes de oír: en HSK 1, dónde estás y quién te habla; en HSK 2, solo quién; en HSK 3, nada.
const HINTS = { 1: ["place", "speaker"], 2: ["speaker"], 3: [] };

export function validateDialogues({ dialogues }) {
  const errors = [];
  const warnings = [];
  const seen = new Set();
  const positions = new Map();
  for (const d of dialogues) {
    if (seen.has(d.id)) errors.push(`${d.id}: id repetido`);
    seen.add(d.id);
    if (d.turns.length !== 2) errors.push(`${d.id}: deben ser dos turnos`);
    for (const hint of ["place", "speaker"]) if (!!d[hint] !== HINTS[d.level].includes(hint)) errors.push(`${d.id}: ${d[hint] ? "sobra" : "falta"} ${hint} en HSK ${d.level}`);
    d.turns.forEach((t, i) => {
      const at = `${d.id} turno ${i + 1}`;
      const err = (m) => errors.push(`${at}: ${m}`);
      for (const line of [t.ask, ...t.options.map((o) => o.line)]) checkWords(line, d.level, { err, warn: (m) => warnings.push(`${at}: ${m}`) });
      if (t.options.length !== 3 || new Set(t.options.map((o) => o.line.pieces.join(""))).size !== 3) err("deben ser tres respuestas distintas");
      if (!t.options[t.answer]) err("respuesta fuera de las opciones");
      if (t.options.some((o) => !o.why)) err("falta un porqué");
    });
    positions.set(d.level, [...(positions.get(d.level) ?? []), ...d.turns.map((t) => t.answer)]);
  }
  // Repartidas: las tres posiciones salen, y ninguna se lleva más de la mitad.
  for (const [level, used] of positions) {
    const counts = [0, 1, 2].map((p) => used.filter((u) => u === p).length);
    if (counts.includes(0) || Math.max(...counts) > used.length / 2) errors.push(`HSK ${level}: las respuestas correctas no están repartidas`);
  }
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
