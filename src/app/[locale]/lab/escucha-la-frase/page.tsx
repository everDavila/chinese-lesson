import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SentencePracticeLab } from "@/components/lab/sentence-practice-lab";
import { buildQuestions } from "@/lib/listen-sentence";
import { seededRng } from "@/lib/pairing";
import { getEntries, LAB_AMOUNT, LAB_LEVELS, lessonOf, parseLabLevel } from "@/lib/practice-sentences-data";

// Demo de «Escucha la frase» (BRIEF-EJERCICIOS-NUEVOS.md): suena una frase y se elige qué significa.
// ?nivel=1|2|3. Sin sesión ni base; no guarda nada. Cada visita arma otra tanda.
// Con avance guardado está en Practicar (/estudiante?ejercicio=frases).
export const metadata: Metadata = {
  title: "Escucha la frase · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/escucha-la-frase">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="escucha-la-frase" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/escucha-la-frase">["searchParams"] }) {
  // Cada visita baraja otra tanda: esto no se puede preparar antes.
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const questions = buildQuestions(getEntries(), level, LAB_AMOUNT, seededRng(randomInt(2 ** 30)));
  return <SentencePracticeLab level={level} levels={LAB_LEVELS} lesson={lessonOf(`HSK ${level}`, questions.map((q) => q.card))} game={{ kind: "listen", questions }} />;
}
