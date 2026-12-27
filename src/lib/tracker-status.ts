import type { WordStatus } from "./student-progress";

/** El punto de color de cada estado en el rastreador: leyenda que filtra, lista, ficha y vista de puntos. */
export const STATUS_DOT: Record<WordStatus, string> = {
  none: "bg-border",
  progress: "bg-rating-2",
  mastered: "bg-rating-3",
  known: "border-2 border-rating-3",
  dismissed: "border border-dashed border-muted-foreground",
};
