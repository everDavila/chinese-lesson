import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LabHistory } from "@/components/lab/lab-history";
import { LandingAudiences } from "@/components/lab/landing-audiences";
import { getDemoLesson } from "@/lib/demo-lesson";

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
  return <LandingAudiences item={item} noteTerms={lesson?.noteTerms} />;
}
