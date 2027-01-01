// Evita reintroducir español regional en los lotes de ejemplos HSK.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const regionalWords = new Set([
  "vosotros", "vosotras", "os", "vuestro", "vuestra", "vuestros", "vuestras", "sois", "estáis", "habéis",
  "vivís", "decís", "venís", "coche", "coches", "ordenador", "ordenadores", "móvil", "móviles",
  "coger", "coge", "coges", "cogéis", "cogen",
]);

const findRegionalSpanish = (text) => {
  if (/^\s*[¡¿]?vale[.!?]?\s*$/iu.test(text)) return "vale";
  return (text.toLocaleLowerCase("es").match(/\p{L}+/gu) ?? [])
    .find((word) => regionalWords.has(word) || /(?:áis|éis)$/u.test(word)) ?? null;
};

// Registro y léxico de España (auditoría 2026-12-10, §6.1). Se vigilan solo en los lotes curados,
// que son los que ve el alumno; los «sin-curar» son la fuente tal cual llegó.
const peninsularWords = new Set([
  "camarero", "camarera", "camareros", "camareras", "tarta", "tartas", "afición", "aficiones",
  "billete", "billetes", "zumo", "zumos", "gafas", "aparcar", "patata", "patatas", "melocotón", "apetece",
]);
const perfectRe = /(?<!\p{L})(?:he|has|ha|hemos|han)\s+(?:\p{L}*(?:ado|ido|ído)|visto|hecho|dicho|escrito|vuelto|puesto|abierto|roto|muerto|cubierto|resuelto|devuelto)(?!\p{L})/iu;
const findPeninsularSpanish = (text) => {
  const perfect = text.match(perfectRe);
  if (perfect) return perfect[0];
  if (/(?<!\p{L})(?:date|daos)\s+prisa(?!\p{L})/iu.test(text)) return "date prisa";
  return (text.toLocaleLowerCase("es").match(/\p{L}+/gu) ?? []).find((word) => peninsularWords.has(word)) ?? null;
};

assert.equal(findPeninsularSpanish("¿Has cenado ya?"), "Has cenado");
assert.equal(findPeninsularSpanish("¿Ya cenaste?"), null);
assert.equal(findPeninsularSpanish("¡Date prisa!"), "date prisa");
assert.equal(findPeninsularSpanish("Este pastel está muy dulce."), null);
assert.equal(findPeninsularSpanish("Ha llegado el tren."), "Ha llegado");
assert.equal(findPeninsularSpanish("Ha ido sola."), "Ha ido");
assert.equal(findRegionalSpanish("¿Os conocéis?"), "os");
assert.equal(findRegionalSpanish("Tiene ocho años."), null);
assert.equal(findRegionalSpanish("El libro vale diez soles."), null);
assert.equal(findRegionalSpanish("¿Se conocen?"), null);

const files = readdirSync("contenido")
  .filter((name) => /^ejemplos-hsk\d+-(?:curados-codex|sin-curar)\.json$/.test(name))
  .sort();
let problems = 0;

for (const file of files) {
  const batch = JSON.parse(readFileSync(`contenido/${file}`, "utf8"));
  for (const example of batch.examples ?? []) {
    for (const sentence of example.sentences ?? []) {
      const match = findRegionalSpanish(sentence.es ?? "") ??
        (file.includes("curados") ? findPeninsularSpanish(sentence.es ?? "") : null);
      if (!match) continue;
      problems++;
      console.log(`✗ ${file} · ${example.hanzi} · «${match}»: ${sentence.es}`);
    }
  }
}

// Lo demás que ve el alumno y no pasa por los lotes de ejemplos: notas culturales, palabras y frases añadidas, y la lección de demo.
const extras = readdirSync("contenido").filter((name) => /^(?:notas-culturales|frases-extra|palabras-extra|leccion-demo).*\.json$/.test(name)).sort();
const spanishTexts = (value, key = "") =>
  typeof value === "string" ? (key === "es" ? [value] : [])
    : value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => spanishTexts(v, Array.isArray(value) ? key : k)) : [];
let extraTexts = 0;
for (const file of extras) {
  for (const text of spanishTexts(JSON.parse(readFileSync(`contenido/${file}`, "utf8")))) {
    extraTexts++;
    const match = findRegionalSpanish(text) ?? findPeninsularSpanish(text);
    if (!match) continue;
    problems++;
    console.log(`✗ ${file} · «${match}»: ${text}`);
  }
}
assert.ok(extraTexts > 0, "No se leyó ningún texto de los archivos extra.");

// Gramática, lecturas, diálogos, escenas, simulacro y tandas: aquí se mira todo texto en español, no solo la clave «es».
// El perfecto con siempre, nunca, últimamente o «mucho» también es natural en Latinoamérica: esas frases se admiten una a una.
const allowed = new Set([
  "Para comprar una casa, siempre han trabajado duro.",
  "¡Cuánto tiempo! ¿Cómo has estado últimamente?",
  "Esta ciudad ha cambiado mucho.",
]);
const allowedPart = "casi nunca se ha resfriado";
const allTexts = (value) =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(allTexts) : [];
const lessons = [
  ...["gramatica", "lecturas", "dialogos", "conversa", "simulacro"].flatMap((dir) => readdirSync(`contenido/${dir}`).filter((n) => n.endsWith(".json")).map((n) => `${dir}/${n}`)),
  ...readdirSync("contenido").filter((n) => /^(?:tandas-hsk\d|matices-hsk\d.*|ordenar-notas|hsk\d-complementos)\.json$/.test(n)),
];
let lessonTexts = 0;
for (const file of lessons) {
  for (const text of allTexts(JSON.parse(readFileSync(`contenido/${file}`, "utf8")))) {
    lessonTexts++;
    if (allowed.has(text)) continue;
    const match = findRegionalSpanish(text) ?? findPeninsularSpanish(text.replace(allowedPart, "")) ?? text.match(/^Quedar para\b.*/u)?.[0];
    if (!match) continue;
    problems++;
    console.log(`✗ ${file} · «${match}»: ${text}`);
  }
}
assert.ok(lessonTexts > 1000, "No se leyeron los textos de gramática y lecturas.");

console.log(problems ? `\n${problems} traducción(es) fuera de la política.` : `✓ ${files.length} lotes y ${extraTexts} textos de ${extras.length} archivos extra, y ${lessonTexts} de ${lessons.length} de gramática, lecturas y demás, usan español neutro latinoamericano.`);
process.exit(problems ? 1 : 0);
