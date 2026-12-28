import data from "../../contenido/gramatica/descompon-hsk-1.json" with { type: "json" };
import { questionsOf, type GrammarItem } from "./grammar-levels.ts";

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
/** Una coma va en `piezas` con todo vacío. `ejemplos`: ids de otras frases del contenido que siguen el molde; puede no haber. */
export type Breakdown = { id: string; status: "draft" | "reviewed"; piezas: BreakdownPiece[]; molde: string; porque: string; ejemplos: string[] };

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
