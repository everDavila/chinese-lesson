import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SentencePracticeLab } from "@/components/lab/sentence-practice-lab";
import { pickSpeakWords } from "@/lib/speak-word";
import { getEntries, LAB_AMOUNT, LAB_LEVELS, lessonOf, parseLabLevel } from "@/lib/practice-sentences-data";

// Piloto de «Habla» (BRIEF-HABLA.md): se lee la palabra en voz alta y se compara con la voz de referencia, sin nota de tono.
// ?nivel=1|2|3. Sin sesión ni base; no guarda nada. Cada visita arma otra tanda. El audio va a Azure por src/actions/speak-word.ts.
export const metadata: Metadata = {
  title: "Habla · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/di-la-palabra">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="di-la-palabra" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/di-la-palabra">["searchParams"] }) {
  // Cada visita baraja otra tanda: esto no se puede preparar antes.
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const words = pickSpeakWords(getEntries(), level, LAB_AMOUNT, randomInt(2 ** 30));
  return <SentencePracticeLab level={level} levels={LAB_LEVELS} lesson={lessonOf(`HSK ${level}`, words)} game={{ kind: "speak", words }} />;
}
