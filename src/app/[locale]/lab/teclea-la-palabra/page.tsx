import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SentencePracticeLab } from "@/components/lab/sentence-practice-lab";
import { buildQuestions } from "@/lib/type-word";
import { seededRng } from "@/lib/pairing";
import { getEntries, getSyllables, LAB_AMOUNT, LAB_LEVELS, lessonOf, parseLabLevel, withCharNotes } from "@/lib/practice-sentences-data";

// Demo de «Teclea la palabra» (BRIEF-EJERCICIOS-NUEVOS.md): se escribe la palabra que falta como en un teclado chino.
// ?nivel=1|2|3. Sin sesión ni base; no guarda nada. Cada visita arma otra tanda.
// Con avance guardado está en Practicar (/estudiante?ejercicio=teclear).
export const metadata: Metadata = {
  title: "Teclea la palabra · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/teclea-la-palabra">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="teclea-la-palabra" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/teclea-la-palabra">["searchParams"] }) {
  // Cada visita baraja otra tanda: esto no se puede preparar antes.
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const questions = withCharNotes(buildQuestions(getEntries(), level, LAB_AMOUNT, getSyllables(), seededRng(randomInt(2 ** 30))));
  return <SentencePracticeLab level={level} levels={LAB_LEVELS} lesson={lessonOf(`HSK ${level}`, questions.map((q) => q.card))} game={{ kind: "type", questions }} />;
}
