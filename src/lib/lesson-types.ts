// Tipos del contenido de una lección tal como lo consume la interfaz.
// Los arma src/lib/lessons.ts desde Supabase, igual para las clases y para
// la demo pública (la lección de ejemplo).

export type Bilingual = { es: string; en: string };

export type Sentence = {
  /** Clave para la rotación entre clases; ausente en la demo local. */
  key?: string;
  zh: string;
  pinyin: string;
  es: string;
  en: string;
  /** Estado editorial: los borradores de IA deben verse como tales en clase. */
  status?: "unreviewed" | "reviewed" | "corrected";
  /** Frase maestra: la marca el admin con una estrella; sale siempre y primera. */
  master?: boolean;
  /** Qué se pinta en cada traducción, si se marcó a mano (contenido/equivalencias.json). */
  mark?: { es?: string; en?: string };
  /** Cuánto encaja con lo que el alumno está aprendiendo (src/lib/sentence-fit.ts); solo en Practicar. */
  fit?: number;
  /** Cuántas de sus palabras no ha visto el alumno (ídem). */
  unseen?: number;
};

export type Sense = {
  pinyin: string;
  category: string;
  meaning: Bilingual;
  nuance?: Bilingual;
  sentences: Sentence[];
};

export type Word = {
  hanzi: string;
  hsk: number;
  culturalNote?: Bilingual;
  senses: Sense[];
};

export type StrokeRole = "semantic" | "phonetic" | "other";

export type CharacterInfo = {
  pinyin: string[];
  radical: string | null;
  decomposition: string;
  components: { char: string; role: StrokeRole; pinyin: string | null }[];
  etymology: {
    type: "ideographic" | "pictographic" | "pictophonetic";
    semantic?: string;
    phonetic?: string;
    hint?: string;
  } | null;
  strokeRoles: StrokeRole[];
};

// Formato de hanzi-writer-data: contornos de cada trazo y su línea central.
export type StrokeData = {
  strokes: string[];
  medians: [number, number][][];
};

export type CharacterCard = {
  char: string;
  info: CharacterInfo | null;
  strokes: StrokeData | null;
};

// Un elemento de la lección: una palabra con el sentido que se enseña hoy.
export type LessonItem = {
  /** Id del sentido en Supabase; ausente en la lección de demo local. */
  senseId?: string;
  /** Número en el temario HSK 1 a 3: solo de esas palabras se puede preguntar a la IA. Solo en Practicar. */
  order?: number;
  word: Word;
  senseIndex: number;
  characters: CharacterCard[];
};

export type NoteTerm = {
  hanzi: string;
  pinyin: string;
  meaning: Bilingual;
};

export type Lesson = {
  title: string;
  items: LessonItem[];
  componentMeanings: Record<string, Bilingual>;
  noteTerms?: Record<string, NoteTerm>;
};
