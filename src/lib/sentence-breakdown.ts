import data from "../../contenido/gramatica/descompon-hsk-1.json" with { type: "json" };
import { questionsOf, sentenceOf, type GrammarItem } from "./grammar-levels.ts";

// «Descompón»: una frase pieza por pieza (qué significa, qué hace ahí), su molde y por qué se dice
// así. Está escrito en contenido/gramatica/descompon-hsk-1.json, igual para todos: al abrirlo no se
// llama a ninguna IA. Está para las 129 frases del piloto, en borrador: solo en /lab. Lógica pura.

/** Lista cerrada: la misma etiqueta para el mismo papel en todas las frases, así se ve el patrón. */
export const CONTENT_LABELS = ["Quién", "A quién", "Con quién", "Qué", "Cuál", "Cuándo", "Dónde", "Acción", "Deseo", "Puede", "Es", "Cómo es", "Cuánto"] as const;
/** Las piezas que en español no existen o van en otro sitio: son las que se resaltan. */
export const GRAMMAR_LABELS = ["Refuerzo", "Además", "Negación", "Ya pasó", "Cambio", "Pregunta", "Propuesta", "Suposición", "Cortesía", "Énfasis", "Medida", "Plural", "De quién"] as const;
export type BreakdownLabel = (typeof CONTENT_LABELS)[number] | (typeof GRAMMAR_LABELS)[number];
export const isGrammarLabel = (label: string): boolean => (GRAMMAR_LABELS as readonly string[]).includes(label);

export type BreakdownPiece = { zh: string; significa: string; etiqueta: BreakdownLabel; /** Nombre que sale en los libros. */ clase: string; aqui: string };
/** Una coma va en `piezas` con todo vacío. `ejemplos`: ids de otras frases del contenido que siguen la estructura; puede no haber. */
export type Breakdown = { id: string; status: "draft" | "reviewed"; piezas: BreakdownPiece[]; molde: string; porque: string; ejemplos: string[]; /** Las piezas agrupadas por su papel en la frase, en orden: 那本书 + 非常 + 好看. */ bloques?: BreakdownBlock[] };
export type BreakdownBlock = { papel: string; /** Cuántas piezas seguidas abarca. */ piezas: number };

export const BREAKDOWNS = data.frases as Breakdown[];

export const breakdownOf = (id: string): Breakdown | undefined => BREAKDOWNS.find((b) => b.id === id);

/** Las frases de ejemplo, en su orden. */
export function examplesOf(breakdown: Breakdown): GrammarItem[] {
  const all = questionsOf(1);
  return breakdown.ejemplos.flatMap((id) => all.find((q) => q.item.id === id)?.item ?? []);
}

// ——— «Estructura de la frase»: la pantalla nueva, por ahora solo en estas tres frases. ———
export const STRUCTURE_IDS: readonly string[] = ["hen-adjetivo-ordena-3", "le-completado-ordena-2", "zai-lugar-ordena-1"];
export const hasStructure = (id: string): boolean => STRUCTURE_IDS.includes(id);

/** Qué hace una palabra, para darle color. Sale de `clase`: no hay que etiquetar nada aparte. */
export type GrammarFamily = "thing" | "action" | "nuance" | "link";
const FAMILY: Record<string, GrammarFamily> = {
  sustantivo: "thing", pronombre: "thing", "pronombre interrogativo": "thing", demostrativo: "thing", número: "thing",
  verbo: "action", "verbo auxiliar": "action", adjetivo: "action",
  adverbio: "nuance",
  clasificador: "link", partícula: "link", preposición: "link", localizador: "link",
};
export const familyOf = (clase: string): GrammarFamily | undefined => FAMILY[clase];

/** El significado para la ficha, en una palabra: «bueno, entretenido» → «bueno»; «(medida de libros)» → «medida». */
export const shortMeaning = (significa: string): string => (significa.startsWith("(medida") ? "medida" : significa.split(/,| \(/)[0]);

/** Las piezas de una frase repartidas en sus bloques, cada una con su posición. */
export function blocksOf(breakdown: Breakdown): { papel: string; piezas: { piece: BreakdownPiece; index: number }[] }[] {
  let from = 0;
  return (breakdown.bloques ?? []).map(({ papel, piezas }) => {
    const start = from;
    from += piezas;
    return { papel, piezas: breakdown.piezas.slice(start, from).map((piece, i) => ({ piece, index: start + i })) };
  });
}

// «Recuerda»: uno por punto de gramática, no por frase. La regla es el título del punto y el par ✗ / ✓ sale de un
// ejercicio de Elige (la frase con su pieza equivocada); `mal` lo cambia cuando esa pieza no enseña el error de verdad.
type ReminderData = { punto: string; status: "draft" | "reviewed"; frase: string; mal?: string[] };
export type Reminder = { rule: string; wrong: string; right: string; es: string; status: "draft" | "reviewed" };
export const REMINDERS = data.recuerda as ReminderData[];

export function reminderOf(itemId: string): Reminder | undefined {
  const all = questionsOf(1);
  const point = all.find((q) => q.item.id === itemId)?.point;
  const found = REMINDERS.find((r) => r.punto === point?.id);
  const model = all.find((q) => q.item.id === found?.frase)?.item;
  if (!point || !found || model?.type !== "elige") return undefined;
  const wrong = found.mal ?? model.pieces.map((zh, i) => (i === model.gap ? model.wrong.piece : zh));
  return { rule: point.title, wrong: wrong.join("") + model.end, right: sentenceOf(model), es: model.es, status: found.status };
}
