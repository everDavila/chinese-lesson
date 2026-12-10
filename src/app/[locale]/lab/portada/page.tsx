import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LabHistory } from "@/components/lab/lab-history";
import { LandingAudiences } from "@/components/lab/landing-audiences";
import { getDemoLesson } from "@/lib/demo-lesson";
import { readStrokes } from "@/lib/hanzi-data";
import type { Bilingual, CharacterInfo, LessonItem } from "@/lib/lesson-types";
import characters from "../../../../../data/characters.json";

// Maqueta de la portada pública con tres botones arriba (estudiantes, profesores y
// Laboratorio) que cambian la página entera. La portada real (/) no cambia hasta el GO de
// Ever. Usa la misma palabra de la Lección de ejemplo que la portada actual.
export const metadata: Metadata = {
  title: "Portada para estudiantes y profesores · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/portada">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Preview />
      </Suspense>
      <LabHistory slug="portada" />
    </>
  );
}

async function Preview() {
  const lesson = await getDemoLesson();
  const item = lesson?.items.find((it) => it.word.hanzi === "认识") ?? lesson?.items[0] ?? null;
  return (
    <LandingAudiences
      item={item}
      studentItem={heroWord("学生", "xuésheng", { es: "estudiante", en: "student" })}
      teacherItem={heroWord("老师", "lǎoshī", { es: "profesor, profesora", en: "teacher" })}
      noteTerms={lesson?.noteTerms}
    />
  );
}

// El trazo del inicio habla a cada público: 学生 para estudiantes y 老师 para profesores (认识
// sigue más abajo, con sus frases). Un visitante no puede leer la tabla de palabras (solo la
// lección de ejemplo, por public_demo_lesson), así que se arman con los trazos de
// public/hanzi-writer y la ficha de data/characters.json, sin tocar la base. Si falta un
// carácter, null: el inicio usa 认识.
function heroWord(hanzi: string, pinyin: string, meaning: Bilingual): LessonItem | null {
  const info = characters as unknown as Record<string, CharacterInfo>;
  const chars = [...hanzi].map((char) => ({ char, info: info[char] ?? null, strokes: readStrokes(char) }));
  if (chars.some((c) => !c.strokes)) return null;
  return { word: { hanzi, hsk: 1, senses: [{ pinyin, category: "noun", meaning, sentences: [] }] }, senseIndex: 0, characters: chars };
}
