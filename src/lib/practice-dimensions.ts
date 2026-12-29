import { EXERCISE_IDS, type ExerciseId } from "./practice-pick.ts";

/** Las cinco dimensiones de «Practicar». Cada ejercicio vive en una; «estudiar» no está: es de «Aprende». */
export type DimensionKey = "voc" | "aud" | "fon" | "esc" | "ctx";

export type DimensionExercise = {
  id: ExerciseId;
  glyph: string;
  /** Clave del nombre en StudentWorkspace; la pista es `${name}Hint`. */
  name: string;
};

export type Dimension = {
  key: DimensionKey;
  glyph: string;
  /** Claves en StudentWorkspace; la pista es `${title}Hint`. */
  title: string;
  exercises: readonly DimensionExercise[];
};

export const DIMENSIONS: readonly Dimension[] = [
  { key: "voc", glyph: "词", title: "dimVocab", exercises: [{ id: "tarjeta", glyph: "卡", name: "exerciseCard" }, { id: "emparejar", glyph: "配", name: "exercisePair" }, { id: "elegir", glyph: "选", name: "exerciseChoose" }] },
  { key: "aud", glyph: "听", title: "dimListen", exercises: [{ id: "escuchar", glyph: "听", name: "exerciseListen" }, { id: "frases", glyph: "句", name: "exerciseSentences" }, { id: "responde", glyph: "答", name: "exerciseReply" }] },
  { key: "fon", glyph: "声", title: "dimPhonetics", exercises: [{ id: "pinyin", glyph: "拼", name: "exercisePinyin" }, { id: "sonidos", glyph: "读", name: "exerciseSounds" }, { id: "tonos", glyph: "声", name: "exerciseTones" }] },
  { key: "esc", glyph: "写", title: "dimWriting", exercises: [{ id: "escribir", glyph: "写", name: "exerciseWrite" }, { id: "teclear", glyph: "打", name: "exerciseType" }] },
  { key: "ctx", glyph: "语", title: "dimContext", exercises: [{ id: "completar", glyph: "填", name: "exerciseFill" }, { id: "ordenar", glyph: "序", name: "exerciseOrder" }, { id: "gramatica", glyph: "语", name: "exerciseGrammar" }] },
];

/** Todos los ejercicios de práctica (sin «estudiar»), en el orden de las tarjetas. */
export const PRACTICE_EXERCISES: readonly DimensionExercise[] = DIMENSIONS.flatMap((d) => d.exercises);

/** Los ejercicios que quedan fuera de las tarjetas: «estudiar» se hace en Aprende. */
export const EXERCISES_OUTSIDE_DIMENSIONS: readonly ExerciseId[] = EXERCISE_IDS.filter((id) => !PRACTICE_EXERCISES.some((e) => e.id === id));
