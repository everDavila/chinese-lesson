// Un tramo de una práctica mezclada («Mis errores»): el ejercicio no muestra su propio final,
// avisa con `onFinish` y el contenedor monta el siguiente. La cabecera cuenta sobre el total de la
// sesión y todas las respuestas comparten la misma sesión.

/** Cómo salió cada pregunta del tramo: el id es el sentido o, en Gramática, la consigna. `null`: ni bien ni mal («Usa la estructura»). */
export type StepOutcome = { id: string; hit: boolean | null };

export type MixedStep = {
  /** Cuántas preguntas van antes de este tramo. */
  offset: number;
  /** Cuántas tiene la sesión entera. */
  total: number;
  title: string;
  sessionId: string;
  onFinish: (outcomes: StepOutcome[]) => void;
};

/** Lo que la cabecera muestra: la posición en la sesión entera, no en el tramo. */
export const stepPosition = (step: MixedStep | undefined, index: number, count: number) =>
  step ? { index: step.offset + index, count: step.total, isLast: index === count - 1 && step.offset + count === step.total } : { index, count, isLast: index === count - 1 };
