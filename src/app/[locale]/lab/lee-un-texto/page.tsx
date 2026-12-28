import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { LevelNav } from "@/components/lab/level-nav";
import { ReadingGame } from "@/components/student/reading-game";
import { LAB_LEVELS, parseLabLevel } from "@/lib/practice-sentences-data";
import type { Reading } from "@/lib/reading";
import data from "../../../../../contenido/lecturas/muestra.json";

// Piloto de «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): un texto por nivel, en borrador. ?nivel=1|2|3.
// Sin sesión ni base; no guarda nada.
export const metadata: Metadata = {
  title: "Lee un texto corto · piloto · Renshi",
  robots: { index: false },
};

const TEXTS: readonly Reading[] = data.texts;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/lee-un-texto">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="lee-un-texto" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/lee-un-texto">["searchParams"] }) {
  const level = parseLabLevel((await searchParams).nivel);
  const text = TEXTS.find((t) => t.level === level) ?? TEXTS[0];
  const next = LAB_LEVELS.find((l) => l > level);
  return (
    <>
      <LevelNav level={level} levels={LAB_LEVELS} />
      {/* La clave es el texto: al cambiar de nivel se empieza de cero. */}
      <ReadingGame key={text.id} text={text} next={next && { href: `/lab/lee-un-texto?nivel=${next}`, label: `Leer el de HSK ${next}` }} />
    </>
  );
}
