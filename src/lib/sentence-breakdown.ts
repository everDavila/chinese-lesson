import data from "../../contenido/gramatica/descompon-hsk-1.json" with { type: "json" };
import { questionsOf, type GrammarItem, type Question } from "./grammar-levels.ts";

// «Descompón»: una frase pieza por pieza (qué significa, qué hace ahí), su molde y por qué se dice
// así. Está escrito en contenido/gramatica/descompon-hsk-1.json, igual para todos: al abrirlo no se
// llama a ninguna IA. Muestra de 10 frases en borrador, solo en /lab. Lógica pura.

/** Lista cerrada: la misma etiqueta para el mismo papel en todas las frases, así se ve el patrón. */
export const CONTENT_LABELS = ["Quién", "Qué", "Cuál", "Cuándo", "Dónde", "Acción", "Deseo", "Es", "Cómo es", "Cuánto"] as const;
/** Las piezas que en español no existen o van en otro sitio: son las que se resaltan. */
export const GRAMMAR_LABELS = ["Refuerzo", "Negación", "Ya pasó", "Pregunta", "Medida", "De quién"] as const;
export type BreakdownLabel = (typeof CONTENT_LABELS)[number] | (typeof GRAMMAR_LABELS)[number];
export const isGrammarLabel = (label: string): boolean => (GRAMMAR_LABELS as readonly string[]).includes(label);

export type BreakdownPiece = { zh: string; significa: string; etiqueta: BreakdownLabel; /** Nombre que sale en los libros. */ clase: string; aqui: string };
/** `ejemplos`: ids de otras frases del mismo contenido que siguen el molde. */
export type Breakdown = { id: string; status: "draft" | "reviewed"; piezas: BreakdownPiece[]; molde: string; porque: string; ejemplos: string[] };

export const BREAKDOWNS = data.frases as Breakdown[];

export const breakdownOf = (id: string): Breakdown | undefined => BREAKDOWNS.find((b) => b.id === id);

/** Las frases que ya tienen «Descompón», para practicarlas seguidas. */
export const breakdownQuestions = (): Question[] => questionsOf(1).filter((q) => breakdownOf(q.item.id));

/** Las frases de ejemplo, en su orden. */
export function examplesOf(breakdown: Breakdown): GrammarItem[] {
  const all = questionsOf(1);
  return breakdown.ejemplos.flatMap((id) => all.find((q) => q.item.id === id)?.item ?? []);
}
