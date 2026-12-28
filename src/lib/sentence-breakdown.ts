import data from "../../contenido/gramatica/descompon-hsk-1.json" with { type: "json" };
import { questionsOf, sentenceOf, type GrammarItem } from "./grammar-levels.ts";

// «Descompón»: una frase pieza por pieza (qué significa, qué hace ahí), su molde y por qué se dice
// así. Está escrito en contenido/gramatica/descompon-hsk-1.json, igual para todos: al abrirlo no se
// llama a ninguna IA. Está para las 129 frases del piloto, en borrador: solo en /lab. Lógica pura.

/** Lista cerrada: la misma etiqueta para el mismo papel en todas las frases, así se ve el patrón. */
export const CONTENT_LABELS = ["Quién", "A quién", "Con quién", "Qué", "Cuál", "Cuándo", "Dónde", "Acción", "Deseo", "Puede", "Es", "Cómo es", "Cuánto"] as const;
/** Las piezas que en español no existen o van en otro sitio: son las que se resaltan. */
export const GRAMMAR_LABELS = ["Refuerzo", "Además", "Negación", "Ya pasó", "Cambio", "Pregunta", "Propuesta", "Suposición", "Cortesía", "Énfasis", "Clasificador", "Plural", "De quién"] as const;
export type BreakdownLabel = (typeof CONTENT_LABELS)[number] | (typeof GRAMMAR_LABELS)[number];

/** Papel de cada bloque. Lista cerrada: lo mismo se llama igual en todas las frases. */
export const BLOCK_ROLES = [
  "Quién", "A quién", "Con quién", "De qué hablas", "Qué", "Cuándo", "Dónde", "Adónde", "Ningún lugar", "Para qué", "Cómo va",
  "Qué hace", "Qué no hace", "Qué pasa", "Qué opina", "Acción", "Acción + 了", "没 + acción", "Ya pasó", "Cambio",
  "Quiere", "Puede", "Hacer qué", "Tiene", "No tiene", "Hay", "No hay",
  "Qué es", "Qué no es", "Quién es", "De quién es", "Cómo se llama", "Qué edad", "Cómo es", "Todos", "También todos",
  "Cuánto", "Cuántos", "Cuánto y qué", "Cuántos y qué", "Cuánto tiempo", "Cuánto cuesta", "Cuánto cada uno",
  "Pregunta", "¿Sí o no?", "Propuesta", "Suposición", "Pide", "Prohíbe", "Cortesía", "Énfasis",
] as const;
export type BlockRole = (typeof BLOCK_ROLES)[number];

export type BreakdownPiece = { zh: string; significa: string; etiqueta: BreakdownLabel; /** Nombre que sale en los libros. */ clase: string; aqui: string };
/** Una coma va en `piezas` con todo vacío. `ejemplos`: ids de otras frases del contenido que siguen la estructura; puede no haber. */
export type Breakdown = { id: string; status: "draft" | "reviewed"; piezas: BreakdownPiece[]; molde: string; porque: string; ejemplos: string[]; /** Las piezas agrupadas por su papel en la frase, en orden: 那本书 + 非常 + 好看. */ bloques: BreakdownBlock[] };
export type BreakdownBlock = { papel: BlockRole; /** Cuántas piezas seguidas abarca. */ piezas: number };

export const BREAKDOWNS = data.frases as Breakdown[];

export const breakdownOf = (id: string): Breakdown | undefined => BREAKDOWNS.find((b) => b.id === id);

/** Las frases de ejemplo, en su orden. */
export function examplesOf(breakdown: Breakdown): GrammarItem[] {
  const all = questionsOf(1);
  return breakdown.ejemplos.flatMap((id) => {
    const item = all.find((q) => q.item.id === id)?.item;
    return item && item.type !== "banco" ? [item] : [];
  });
}

// ——— «Estructura de la frase» ———

/** Qué hace una palabra, para darle color. Sale de `clase`: no hay que etiquetar nada aparte. */
export type GrammarFamily = "thing" | "action" | "nuance" | "link";
const FAMILY: Record<string, GrammarFamily> = {
  sustantivo: "thing", pronombre: "thing", "pronombre interrogativo": "thing", demostrativo: "thing", número: "thing",
  verbo: "action", "verbo auxiliar": "action", adjetivo: "action",
  adverbio: "nuance",
  clasificador: "link", partícula: "link", preposición: "link", localizador: "link",
};
export const familyOf = (clase: string): GrammarFamily | undefined => FAMILY[clase];

/** La palabra que se explica al abrir: la primera que arma la frase (本, 了, 在), que en español no se ve. */
export const keyPiece = (id: string): number => Math.max(0, breakdownOf(id)?.piezas.findIndex((p) => familyOf(p.clase) === "link") ?? 0);

/** El significado para la ficha, en una palabra: «bueno, entretenido» → «bueno»; «(clasificador de libros)» → «clasificador». */
export const shortMeaning = (significa: string): string => (significa.startsWith("(clasificador") ? "clasificador" : significa.replace(/^\((.*)\)$/, "$1").split(/,| \(/)[0]);

/** Las piezas de una frase repartidas en sus bloques, cada una con su posición. */
export function blocksOf(breakdown: Breakdown): { papel: BlockRole; piezas: { piece: BreakdownPiece; index: number }[] }[] {
  let from = 0;
  return breakdown.bloques.map(({ papel, piezas }) => {
    const start = from;
    from += piezas;
    return { papel, piezas: breakdown.piezas.slice(start, from).map((piece, i) => ({ piece, index: start + i })) };
  });
}

// «Recuerda»: uno por punto de gramática, no por frase. La regla es el título del punto y el par ✗ / ✓ sale de un
// ejercicio de Elige (la frase con su pieza equivocada); `mal` lo cambia cuando esa pieza no enseña el error de verdad.
type ReminderData = { punto: string; status: "draft" | "reviewed"; frase: string; mal?: string[]; /** Qué falla en el ✗, cuando la regla sola no lo dice. */ nota?: string };
export type Reminder = { rule: string; note?: string; wrong: string; right: string; es: string; status: "draft" | "reviewed" };
export const REMINDERS = data.recuerda as ReminderData[];

export function reminderOf(itemId: string): Reminder | undefined {
  const all = questionsOf(1);
  const point = all.find((q) => q.item.id === itemId)?.point;
  const found = REMINDERS.find((r) => r.punto === point?.id);
  const model = all.find((q) => q.item.id === found?.frase)?.item;
  if (!point || !found || model?.type !== "elige") return undefined;
  const wrong = found.mal ?? model.pieces.map((zh, i) => (i === model.gap ? model.wrong.piece : zh));
  return { rule: point.title, note: found.nota, wrong: wrong.join("") + model.end, right: sentenceOf(model), es: model.es, status: found.status };
}

/**
 * Lo que la frase correcta tiene y la otra no: [antes, lo que cambia, después]. Si cambia más de una palabra corta
 * (el orden de media frase) o solo sobra algo en la otra, no hay nada que subrayar.
 */
export function changedPart(right: string, wrong: string): [string, string, string] {
  let start = 0;
  while (start < right.length && right[start] === wrong[start]) start++;
  let end = 0;
  while (end < Math.min(right.length, wrong.length) - start && right.at(-1 - end) === wrong.at(-1 - end)) end++;
  const changed = right.slice(start, right.length - end);
  return changed && changed.length <= 3 ? [right.slice(0, start), changed, right.slice(right.length - end)] : [right, "", ""];
}
