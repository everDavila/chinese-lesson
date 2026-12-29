import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { LevelNav } from "@/components/lab/level-nav";
import { CutGame } from "@/components/student/cut-game";
import { buildCutQuestions } from "@/lib/cuts";
import { seededRng, shuffled } from "@/lib/pairing";
import { LAB_LEVELS, parseLabLevel } from "@/lib/practice-sentences-data";
import data from "../../../../../contenido/cortes/muestra.json";
import explained from "../../../../../contenido/gramatica/descompon-hsk-1.json";
import hsk1 from "../../../../../contenido/gramatica/hsk-1.json";
import hsk2 from "../../../../../contenido/gramatica/hsk-2.json";
import hsk3 from "../../../../../contenido/gramatica/hsk-3.json";

// Piloto de «Reconoce las palabras» (BRIEF-RECONOCE-LAS-PALABRAS.md): 24 oraciones por nivel, de ocho en ocho. ?nivel=1|2|3.
// Sin sesión ni base; no guarda nada. Cada visita las baraja.
export const metadata: Metadata = {
  title: "Reconoce las palabras · piloto · Renshi",
  robots: { index: false },
};

const GRAMMAR: Record<number, { points: { items: Parameters<typeof buildCutQuestions>[1] }[] }> = { 1: hsk1, 2: hsk2, 3: hsk3 };
/** HSK 1 ya está explicado palabra por palabra en «Descompón»; los otros niveles llevan `means` en la muestra. */
const EXPLAINED = new Map(explained.frases.map((f) => [f.id, f.piezas.map((p) => p.significa)]));
const QUESTIONS = new Map(LAB_LEVELS.map((l) => [l, buildCutQuestions(data.sentences.filter((s) => s.level === l), GRAMMAR[l].points.flatMap((p) => p.items), l === 1 ? EXPLAINED : undefined)]));

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/reconoce-las-palabras">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="reconoce-las-palabras" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/reconoce-las-palabras">["searchParams"] }) {
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const questions = shuffled(QUESTIONS.get(level) ?? [], seededRng(randomInt(2 ** 30)));
  const next = LAB_LEVELS.find((l) => l > level);
  return (
    <>
      <LevelNav level={level} levels={LAB_LEVELS} />
      {/* La clave es el nivel: al cambiarlo se empieza de cero. */}
      <CutGame key={level} level={level} questions={questions} next={next && { href: `/lab/reconoce-las-palabras?nivel=${next}`, label: `Seguir con HSK ${next}` }} />
    </>
  );
}
