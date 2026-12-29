import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { LevelNav } from "@/components/lab/level-nav";
import { ReplyGame } from "@/components/student/reply-game";
import type { Dialogue } from "@/lib/dialogue";
import { LAB_LEVELS, parseLabLevel } from "@/lib/practice-sentences-data";
import data from "../../../../../contenido/dialogos/muestra.json";

// Piloto de «Responde» (BRIEF-RESPONDE.md): cuatro conversaciones de dos turnos por nivel, en borrador. ?nivel=1|2|3.
// Sin sesión ni base; no guarda nada.
export const metadata: Metadata = {
  title: "Responde · piloto · Renshi",
  robots: { index: false },
};

const DIALOGUES: readonly Dialogue[] = data.dialogues;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/responde">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="responde" />
    </>
  );
}

async function Game({ searchParams }: { searchParams: PageProps<"/[locale]/lab/responde">["searchParams"] }) {
  const level = parseLabLevel((await searchParams).nivel);
  const next = LAB_LEVELS.find((l) => l > level);
  return (
    <>
      <LevelNav level={level} levels={LAB_LEVELS} />
      {/* La clave es el nivel: al cambiarlo se empieza de cero. */}
      <ReplyGame key={level} level={level} dialogues={DIALOGUES.filter((d) => d.level === level)} next={next && { href: `/lab/responde?nivel=${next}`, label: `Seguir con HSK ${next}` }} />
    </>
  );
}
