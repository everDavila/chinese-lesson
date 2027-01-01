// «Reportar» en las prácticas (design/practicar/DIRECCION-VISUAL.md, panel de abajo): qué se
// guarda de cada reporte y cómo se valida antes de mandarlo a la base. Lógica pura: la usan el
// diálogo del alumno, la server action (que valida de nuevo) y la lista de revisión del equipo.
// Los mismos valores y largos están en la migración 20261227020000_reportes_de_contenido.sql; la lista de
// ejercicios, en la última que la amplió (20261229200000).

export const REPORT_REASONS = ["wrong_answer", "also_valid", "bad_question", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  wrong_answer: "La respuesta correcta está mal",
  also_valid: "Mi respuesta también vale",
  bad_question: "La pregunta está mal",
  other: "Otro problema",
};

/** Los motivos dichos según el ejercicio. «preguntar» es un piloto retirado: se queda por los reportes que ya llegaron. En «Escribir» lo que falla son los trazos. */
const OWN_REASONS: Partial<Record<ReportExercise, Partial<Record<ReportReason, string>>>> = {
  preguntar: { wrong_answer: "La respuesta está mal", other: REPORT_REASON_LABEL.other },
  escribir: { wrong_answer: "El carácter o un trazo está mal", also_valid: "Lo escribí bien y lo marcó mal", bad_question: "El significado o el pinyin está mal", other: REPORT_REASON_LABEL.other },
};

export const reasonOptions = (exercise: ReportExercise): { reason: ReportReason; label: string }[] => {
  const labels = OWN_REASONS[exercise] ?? REPORT_REASON_LABEL;
  return REPORT_REASONS.flatMap((reason) => (labels[reason] ? [{ reason, label: labels[reason] }] : []));
};

export const REPORT_EXERCISES = ["elegir", "completar", "oir", "pinyin", "tonos", "ordenar", "sonidos", "gramatica", "corregir", "preguntar", "escribir", "frases", "teclear"] as const;
export type ReportExercise = (typeof REPORT_EXERCISES)[number];

export const REPORT_EXERCISE_LABEL: Record<ReportExercise, string> = {
  elegir: "Elegir",
  completar: "Completar",
  oir: "Oír",
  pinyin: "Pinyin",
  tonos: "Tonos",
  ordenar: "Ordenar",
  sonidos: "¿Cómo se lee?",
  gramatica: "Gramática",
  corregir: "Corregir mi chino",
  preguntar: "Preguntar en la ficha",
  escribir: "Escribir",
  frases: "Frases",
  teclear: "Teclear",
};

export const REPORT_LIMITS = { itemId: 80, text: 300, comment: 500 } as const;

/** Reportes por alumno y día (hora de Lima). Lo hace cumplir la base; aquí solo para el texto. */
export const REPORTS_PER_DAY = 30;

/** Lo que el ejercicio sabe de la pregunta en pantalla: lo que se ve, no lo que se calcula. */
export type ReportTarget = {
  exercise: ReportExercise;
  /** sense_id de la palabra, o id del ítem (consigna de gramática, frase de Ordenar). */
  itemId: string;
  /** El texto de la pregunta tal como se mostró. */
  question: string;
  /** La respuesta correcta tal como se mostró. */
  expected: string;
  /** Lo que respondió el alumno. */
  answer: string;
  correct: boolean;
};

export type ReportInput = ReportTarget & { reason: ReportReason; comment: string };

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T => typeof value === "string" && (list as readonly string[]).includes(value);

/** Espacios de más fuera y recortado al largo máximo (los textos mostrados pueden ser largos). */
const clip = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Valida un reporte que llega del navegador. Devuelve null si algo no es lo que debe (ejercicio o
 * motivo fuera de la lista, sin ítem, sin pregunta, comentario más largo que el máximo). Los
 * textos mostrados se recortan; el comentario no: si pasa del máximo, se rechaza.
 */
export function normalizeReport(input: unknown): ReportInput | null {
  if (typeof input !== "object" || input === null) return null;
  const r = input as Record<string, unknown>;
  if (!isOneOf(REPORT_EXERCISES, r.exercise) || !isOneOf(REPORT_REASONS, r.reason)) return null;
  if (typeof r.itemId !== "string" || typeof r.question !== "string" || typeof r.expected !== "string" || typeof r.answer !== "string") return null;
  if (typeof r.correct !== "boolean" || typeof r.comment !== "string") return null;
  const itemId = r.itemId.trim();
  if (!itemId || itemId.length > REPORT_LIMITS.itemId) return null;
  const question = clip(r.question, REPORT_LIMITS.text);
  if (!question) return null;
  const comment = r.comment.trim();
  if (comment.length > REPORT_LIMITS.comment) return null;
  return {
    exercise: r.exercise,
    itemId,
    question,
    expected: clip(r.expected, REPORT_LIMITS.text),
    answer: clip(r.answer, REPORT_LIMITS.text),
    correct: r.correct,
    reason: r.reason,
    comment,
  };
}
