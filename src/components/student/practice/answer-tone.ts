// Colores de resultado de Practicar: una sola fuente para el panel de abajo
// (FeedbackPanel) y para las respuestas marcadas (AnswerOption, fichas, parejas).
// Verde = rating-3, rojo = rating-1. `destructive` queda para acciones de borrar:
// no es el rojo de «fallaste».
// `partial` (ámbar, rating-2): ni acierto ni fallo, como «usa la estructura» en Gramática.
export type AnswerTone = "right" | "wrong" | "partial";

export const ANSWER_TONE = {
  right: { border: "border-rating-3", surface: "border-rating-3 bg-rating-3/15", solid: "bg-rating-3 text-black", text: "text-rating-3" },
  partial: { border: "border-rating-2", surface: "border-rating-2 bg-rating-2/15", solid: "bg-rating-2 text-black", text: "text-rating-2" },
  wrong: { border: "border-rating-1", surface: "border-rating-1 bg-rating-1/15", solid: "bg-rating-1 text-black", text: "text-rating-1" },
} as const;
