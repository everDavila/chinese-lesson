import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SoundsGame } from "@/components/student/sounds-game";
import { getDemoLesson } from "@/lib/demo-lesson";
import { benchLesson } from "@/lib/xiaomo-bench-sample";

// Piloto «Sonidos»: pinyin → hanzi y hanzi → pinyin entre sonidos parecidos. Aún no está en
// Practicar del alumno: Ever lo quiere afinar antes. Usa la lección de ejemplo de la base (o la del
// banco de pruebas si la base falla) y no guarda nada. Lógica en src/lib/sounds.ts.
export const metadata: Metadata = {
  title: "Sonidos · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/sonidos">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Game />
      </Suspense>
      <LabHistory slug="sonidos" />
    </>
  );
}

async function Game() {
  const lesson = (await getDemoLesson()) ?? benchLesson();
  return <SoundsGame lesson={lesson} />;
}
