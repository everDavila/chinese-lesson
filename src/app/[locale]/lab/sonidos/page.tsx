import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SoundsGame } from "@/components/student/sounds-game";
import { getDemoLesson } from "@/lib/demo-lesson";
import { benchLesson } from "@/lib/xiaomo-bench-sample";

// Piloto «¿Cómo se lee?» (antes «Sonidos»): lectura pinyin → hanzi y hanzi → pinyin. Desde 2026-12-26
// está también en Practicar (?ejercicio=sonidos, con cualquier fuente); aquí queda la demo. Usa la lección de ejemplo de la base (o la del
// banco de pruebas si la base falla) y no guarda nada. Lógica en src/lib/sounds.ts.
export const metadata: Metadata = {
  title: "¿Cómo se lee? · piloto · Renshi",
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
