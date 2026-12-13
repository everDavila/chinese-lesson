import "server-only";

import characters from "../../data/characters.json";
import { readStrokes } from "./hanzi-data";
import type { Bilingual, CharacterInfo, LessonItem } from "./lesson-types";

// La palabra que se dibuja en el inicio de la portada habla a cada público: 学生 para
// estudiantes y 老师 para profesores (认识 sigue más abajo, con sus frases). Un visitante no
// puede leer la tabla de palabras (solo la lección de ejemplo, por public_demo_lesson), así que
// se arman con los trazos de public/hanzi-writer y la ficha de data/characters.json, sin tocar
// la base. Si falta un carácter, null: el inicio usa 认识.
function heroWord(hanzi: string, pinyin: string, meaning: Bilingual): LessonItem | null {
  const info = characters as unknown as Record<string, CharacterInfo>;
  const chars = [...hanzi].map((char) => ({ char, info: info[char] ?? null, strokes: readStrokes(char) }));
  if (chars.some((c) => !c.strokes)) return null;
  return { word: { hanzi, hsk: 1, senses: [{ pinyin, category: "noun", meaning, sentences: [] }] }, senseIndex: 0, characters: chars };
}

export function heroWords(): { studentItem: LessonItem | null; teacherItem: LessonItem | null } {
  return {
    studentItem: heroWord("学生", "xuésheng", { es: "estudiante", en: "student" }),
    teacherItem: heroWord("老师", "lǎoshī", { es: "profesor, profesora", en: "teacher" }),
  };
}
