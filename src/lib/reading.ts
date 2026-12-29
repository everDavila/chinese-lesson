// «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): formato de contenido/lecturas/*.json y lo poco que se calcula con él.
// Los textos los revisa scripts/lecturas-validar.mjs.

export type ReadingLine = {
  /** Palabras y signos, en orden. */
  pieces: string[];
  /** Uno por pieza; vacío en los signos. */
  pinyin: string[];
  /** Lo que significa cada pieza en esta frase, no en el diccionario; vacío en los signos. */
  glosses: string[];
  es: string;
};

/** Una pregunta u opción: texto en español, o chino partido en palabras como las oraciones del texto. */
export type Phrase = string | ReadingLine;

/** HSK 1, todo en español; HSK 2, la pregunta en chino; desde HSK 3, también las opciones. */
export type ReadingQuestion = {
  question: Phrase;
  options: Phrase[];
  /** Posición de la correcta. */
  answer: number;
  /** Los trozos del texto que la responden, cada uno en su línea (desde 1). */
  evidence: { line: number; text: string }[];
  why: string;
};

export type Reading = {
  id: string;
  level: number;
  status: string;
  title: string;
  titleEs: string;
  /** Relato, Chiste, Cultura o Perfil. */
  kind: string;
  lines: ReadingLine[];
  questions: ReadingQuestion[];
};

export type LookedUp = { zh: string; pinyin: string; gloss: string };

/** Lo que se muestra al tocar una pieza; null en los signos. */
export function wordAt(line: ReadingLine, index: number): LookedUp | null {
  const gloss = line.glosses[index];
  return gloss ? { zh: line.pieces[index], pinyin: line.pinyin[index], gloss } : null;
}

const OPENING = /^[“‘（《]$/;
/**
 * Las piezas en grupos que no se separan al cambiar de renglón: cada palabra con los signos que la siguen, y las
 * comillas que abren con la palabra que abren. Un 。 no puede empezar renglón. Devuelve posiciones en `pieces`.
 */
export function unbreakable(line: ReadingLine): number[][] {
  const groups: number[][] = [];
  line.pieces.forEach((p, i) => {
    const last = groups.at(-1);
    const afterOpening = i > 0 && OPENING.test(line.pieces[i - 1]);
    if (last && (afterOpening || (!line.glosses[i] && !OPENING.test(p)))) last.push(i);
    else groups.push([i]);
  });
  return groups;
}

/** Posiciones, en una oración, de las piezas que responden la pregunta. */
export function evidenceIn(question: ReadingQuestion, lines: readonly ReadingLine[], index: number): ReadonlySet<number> {
  const found = new Set<number>();
  const { pieces } = lines[index];
  for (const e of question.evidence) {
    if (e.line !== index + 1) continue;
    for (let from = 0; from < pieces.length; from++) {
      let text = "";
      let to = from;
      while (to < pieces.length && text.length < e.text.length) text += pieces[to++];
      if (text !== e.text) continue;
      for (let i = from; i < to; i++) found.add(i);
      break;
    }
  }
  return found;
}

/** Suma una palabra mirada. La misma palabra cuenta una vez, aunque se toque en dos sitios. */
export const addLookup = (seen: readonly LookedUp[], word: LookedUp): readonly LookedUp[] => (seen.some((w) => w.zh === word.zh) ? seen : [...seen, word]);

export const countRight = (questions: readonly ReadingQuestion[], answers: readonly number[]) => questions.filter((q, i) => answers[i] === q.answer).length;

/** La oración entera, tal como se generó su audio (el reproductor lo busca por el texto exacto). */
export const lineText = (line: ReadingLine) => line.pieces.join("");

/** Lo que dice, en su idioma, y su traducción si va en chino. */
export const phraseText = (p: Phrase) => (typeof p === "string" ? p : lineText(p));
export const phraseEs = (p: Phrase) => (typeof p === "string" ? undefined : p.es);

/** Sueltos, estos suenan distinto que en la frase (只 zhǐ / zhī, 一 yī / yí, 着 zhe / zháo): mejor callar que contradecir el pinyin. */
const AMBIGUOUS_ALONE = /^[一不了着的地得只还都行上长过]$/;
export const soundsAlone = (zh: string) => !AMBIGUOUS_ALONE.test(zh);

export type Help = { words: number; translated: number; pinyin: boolean; heard: number };

/** «Leíste sin ayuda.» o «Leíste con pinyin, miraste 3 palabras y escuchaste 1 oración.» */
export function helpSummary({ words, translated, pinyin, heard }: Help): string {
  const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const parts = [
    pinyin && "leíste con pinyin",
    words > 0 && `miraste ${count(words, "palabra", "palabras")}`,
    heard > 0 && `escuchaste ${count(heard, "oración", "oraciones")}`,
    translated > 0 && `tradujiste ${count(translated, "pregunta", "preguntas")}`,
  ].filter((p) => p !== false);
  if (!parts.length) return "Leíste sin ayuda.";
  const text = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}`;
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}
