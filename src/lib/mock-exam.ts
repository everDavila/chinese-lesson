// Simulacro HSK 3 (BRIEF-SIMULACRO.md), piloto en /lab/simulacro: la forma de contenido/simulacro/piloto.json, las
// partes y sus tiempos, el texto que suena en cada audio y el resultado. Lógica pura.
//
// En el JSON cada pantalla dice desde qué número empieza (`from`) y la respuesta es la posición en sus opciones. En las
// escenas, réplicas y bancos las opciones se comparten entre varias preguntas y sobra una.

export type Pieces = { pieces: string[]; pinyin?: string[]; es: string };
export type Line = Pieces & { voice?: "hombre" | "mujer" };

type Base = { id: string; from: number };
export type SceneItem = Base & { part: "escucha"; type: "escena"; options: string[]; questions: { lines: Line[]; answer: number; why: string }[] };
export type HeardItem = Base & { part: "escucha"; type: "dialogo" | "texto-oido"; lines: Line[]; question: Pieces; options: Pieces[]; answer: number; why: string };
export type RepliesItem = Base & { part: "lectura"; type: "replicas"; options: Pieces[]; questions: { question: Pieces; answer: number; why: string }[] };
export type BankQuestion = { ask?: Pieces; before: Pieces; after: Pieces; reply?: Pieces; es: string; answer: number; why: string };
export type BankItem = Base & { part: "lectura"; type: "banco"; options: Pieces[]; questions: BankQuestion[] };
export type TextQuestion = { question: Pieces; options: Pieces[]; answer: number; why: string };
export type TextItem = Base & { part: "lectura"; type: "texto"; lines: Pieces[]; questions: TextQuestion[] };
export type CharQuestion = { before: Pieces; hint: string; answerText: string; after: Pieces; es: string; why: string };
export type CharItem = Base & { part: "escritura"; type: "caracter"; questions: CharQuestion[] };
export type SentenceQuestion = { scene: string; word: Pieces; model: Pieces };
export type SentenceItem = Base & { part: "escritura"; type: "frase"; questions: SentenceQuestion[] };

export type ReadingItem = RepliesItem | BankItem | TextItem;
export type ExamItem = SceneItem | HeardItem | ReadingItem | CharItem | SentenceItem;
export type Exam = { items: ExamItem[] };

export const zh = (p: Pieces) => p.pieces.join("");
/** El pinyin de una frase, con espacios entre palabras y la puntuación pegada. */
export const pinyinOf = (p: Pieces) =>
  p.pieces.map((piece, i) => p.pinyin?.[i] || (/^\p{Script=Han}/u.test(piece) ? "" : piece)).join(" ").replace(/ ([，。？！：、；“”,.?!])/gu, "$1").replace(/\s+/g, " ").trim();

/** Minutos de lectura y de escritura (la mitad del examen); la escucha dura lo que duran sus audios. */
export const MINUTES = { reading: 15, writing: 10 } as const;
/** Como en la muestra oficial: cada audio suena dos veces, con una pausa, y después queda un rato para marcar. */
export const PLAYS = 2;
export const PAUSE_MS = 2000;
export const ANSWER_SECONDS = 12;

/** Una opción: en chino (con su traducción) o, en las escenas que reemplazan a las fotos, solo en español. */
export type Option = { zh?: Pieces; es: string };

/** Una pregunta de la escucha, ya con su número y con el texto exacto de su audio. */
export type Heard = {
  n: number;
  kind: "escena" | "dialogo" | "texto-oido";
  lines: Line[];
  question?: Pieces;
  options: Option[];
  answer: number;
  why: string;
  /** Clave del mp3: «女：…男：…问：…», cada parte con su voz. */
  script: string;
  /** Lo mismo sin las marcas de voz, para la voz del navegador si falta el mp3. */
  spoken: string;
};

const mark = (voice: Line["voice"]) => (voice === "hombre" ? "男" : "女");

/** El texto de un audio: cada línea con la marca de su voz y, si hay pregunta, «问：» antes de ella. */
export function audioScript(lines: readonly Line[], question?: Pieces): { script: string; spoken: string } {
  const script = lines.map((l) => `${mark(l.voice)}：${zh(l)}`).join("") + (question ? `问：${zh(question)}` : "");
  const spoken = [...lines.map(zh), ...(question ? [zh(question)] : [])].join("");
  return { script, spoken };
}

/** Las 15 preguntas de la escucha, en orden. */
export function listeningOf(exam: Exam): Heard[] {
  return exam.items.flatMap((it): Heard[] => {
    if (it.type === "escena") {
      const options = it.options.map((es) => ({ es }));
      return it.questions.map((q, i) => ({ n: it.from + i, kind: "escena", lines: q.lines, options, answer: q.answer, why: q.why, ...audioScript(q.lines) }));
    }
    if (it.type === "dialogo" || it.type === "texto-oido") {
      return [{ n: it.from, kind: it.type, lines: it.lines, question: it.question, options: it.options.map((p) => ({ zh: p, es: p.es })), answer: it.answer, why: it.why, ...audioScript(it.lines, it.question) }];
    }
    return [];
  });
}

export const readingOf = (exam: Exam) => exam.items.filter((it): it is ReadingItem => it.part === "lectura");
export const charsOf = (exam: Exam) => exam.items.filter((it): it is CharItem => it.type === "caracter");
export const sentencesOf = (exam: Exam) => exam.items.filter((it): it is SentenceItem => it.type === "frase");

/** Lo elegido en cada pregunta (por su número). Lo que falta quedó sin responder. */
export type Answers = Readonly<Record<number, number>>;
/** Lo tecleado: los caracteres y las frases, por número. */
export type Typed = Readonly<Record<number, string>>;

export type PartScore = { right: number; count: number };

const choiceTally = (list: readonly { n: number; answer: number }[], answers: Answers): PartScore => ({ right: list.filter((q) => answers[q.n] === q.answer).length, count: list.length });

/** Las preguntas de lectura con su número y su respuesta, en orden. */
export const readingAnswers = (exam: Exam) => readingOf(exam).flatMap((it) => it.questions.map((q, i) => ({ n: it.from + i, answer: q.answer })));

/** Un carácter está bien si es exactamente el pedido (sin espacios alrededor). */
export const charRight = (q: CharQuestion, typed: string | undefined) => (typed ?? "").trim() === q.answerText;

/** Lo que se corrige solo. Las frases van aparte: las revisa la IA y no suman. */
export function scoreExam(exam: Exam, answers: Answers, typed: Typed) {
  const listening = choiceTally(listeningOf(exam), answers);
  const reading = choiceTally(readingAnswers(exam), answers);
  const chars = charsOf(exam).flatMap((it) => it.questions.map((q, i) => charRight(q, typed[it.from + i])));
  const writing = { right: chars.filter(Boolean).length, count: chars.length };
  const parts = [listening, reading, writing];
  return { listening, reading, writing, total: { right: parts.reduce((n, p) => n + p.right, 0), count: parts.reduce((n, p) => n + p.count, 0) } };
}

export type Standing = "far" | "near" | "above";
/** Contra el 60 % que pide el examen (180 de 300). Con 33 preguntas el margen es de unos 17 puntos: dentro de él no se afirma nada. */
export function standing({ right, count }: PartScore): Standing {
  const share = count ? right / count : 0;
  return share < 0.45 ? "far" : share < 0.75 ? "near" : "above";
}

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// ── Lo que se guarda en el navegador para seguir si se cierra ──────────────

export type Stage = "intro" | "listening" | "before-reading" | "reading" | "before-writing" | "writing" | "done";
export const STAGES: readonly Stage[] = ["intro", "listening", "before-reading", "reading", "before-writing", "writing", "done"];

export type Saved = {
  v: 1;
  stage: Stage;
  answers: Answers;
  typed: Typed;
  /** Pregunta de la escucha en curso (índice). */
  heard: number;
  /** Hora (ms) en que se acaba la parte con reloj en curso. */
  deadline: number | null;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lee lo guardado; null si no hay o no tiene la forma esperada. */
export function parseSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(v) || v.v !== 1 || !STAGES.includes(v.stage as Stage) || !isRecord(v.answers) || !isRecord(v.typed)) return null;
  if (typeof v.heard !== "number" || !(v.deadline === null || typeof v.deadline === "number")) return null;
  const answers = Object.fromEntries(Object.entries(v.answers).filter(([k, a]) => /^\d+$/.test(k) && Number.isInteger(a)).map(([k, a]) => [Number(k), a as number]));
  const typed = Object.fromEntries(Object.entries(v.typed).filter(([k, t]) => /^\d+$/.test(k) && typeof t === "string").map(([k, t]) => [Number(k), (t as string).slice(0, 80)]));
  return { v: 1, stage: v.stage as Stage, answers, typed, heard: Math.max(0, Math.floor(v.heard)), deadline: v.deadline as number | null };
}
