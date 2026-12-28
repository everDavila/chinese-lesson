// Valida las preguntas del Simulacro (BRIEF-SIMULACRO.md): nivel y pinyin de cada palabra, cuántas hay de cada tipo, una
// respuesta por pregunta, opciones distintas y respuestas repartidas entre A, B y C.
// Uso: node scripts/simulacro-validar.mjs [archivo.json]. No dice si suena natural ni si otra respuesta también vale: eso lo dice una persona.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkWords } from "./lecturas-validar.mjs";

/** Preguntas de cada tipo en el piloto: la mitad del examen. */
const PLAN = { escena: 5, dialogo: 5, "texto-oido": 5, replicas: 5, banco: 5, texto: 5, caracter: 3, frase: 2 };
const text = (o) => (typeof o === "string" ? o : o.pieces.join(""));
const HAN = /\p{Script=Han}/u;

export function validateExam({ items }) {
  const errors = [];
  const warnings = [];
  const counts = {};
  const letters = [0, 0, 0];
  let number = 1;
  for (const it of items) {
    const err = (m) => errors.push(`${it.id}: ${m}`);
    // Todo lo que va en chino, a cualquier profundidad. Aquí no hay significado palabra por palabra.
    const visit = (o) => {
      if (Array.isArray(o)) return o.forEach(visit);
      if (!o || typeof o !== "object") return;
      if (!o.pieces) return Object.values(o).forEach(visit);
      checkWords({ ...o, glosses: o.pieces.map((p) => (HAN.test(p) ? "-" : "")), es: "-" }, 3, { err, warn: (m) => warnings.push(`${it.id}: ${m}`) });
    };
    visit(it);
    const questions = it.questions ?? [it];
    counts[it.type] = (counts[it.type] ?? 0) + questions.length;
    if (it.from !== number) err(`debería empezar en la ${number}`);
    number += questions.length;
    if (it.type === "frase") {
      for (const q of questions) if (!q.scene || !q.model.pieces.join("").includes(text(q.word))) err("falta la escena o la frase modelo no usa la palabra");
      continue;
    }
    for (const q of questions) if (!q.why) err("falta un porqué");
    if (it.type === "caracter") {
      for (const q of questions) checkWords({ pieces: [q.answerText], pinyin: [q.hint], glosses: ["-"], es: "-" }, 3, { err, warn: err });
      continue;
    }
    const shared = !!it.questions && !!it.options;
    for (const q of questions) {
      const options = q.options ?? it.options;
      if (!options[q.answer]) err("respuesta fuera de las opciones");
      if (new Set(options.map(text)).size !== options.length) err("opciones repetidas");
      if (!shared && options.length !== 3) err("deben ser tres opciones");
      if (!shared) letters[q.answer]++;
    }
    // En los grupos cada opción se usa una vez y sobra una.
    if (shared && (new Set(questions.map((q) => q.answer)).size !== questions.length || it.options.length !== questions.length + 1)) err("cada opción debe usarse una vez y sobrar una");
  }
  for (const [type, n] of Object.entries(PLAN)) if (counts[type] !== n) errors.push(`${type}: hay ${counts[type] ?? 0} y deben ser ${n}`);
  const total = letters.reduce((a, b) => a + b, 0);
  if (Math.max(...letters) > total / 2 || Math.min(...letters) < total / 5) errors.push(`respuestas mal repartidas entre A, B y C: ${letters}`);
  return { errors, warnings, total: number - 1, letters };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const { errors, warnings, total, letters } = validateExam(JSON.parse(readFileSync(process.argv[2] ?? join(root, "contenido/simulacro/piloto.json"), "utf8")));
  for (const w of new Set(warnings)) console.log(`  aviso ${w}`);
  for (const e of new Set(errors)) console.log(`✗ ${e}`);
  console.log(`${total} preguntas · A, B, C: ${letters.join(", ")} · ${errors.length ? `${errors.length} errores` : "Sin errores"}`);
  process.exitCode = errors.length ? 1 : 0;
}
