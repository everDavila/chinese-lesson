import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { LabHistory } from "@/components/lab/lab-history";
import { LandingAudiences } from "@/components/landing/landing-audiences";
import { getDemoLesson } from "@/lib/demo-lesson";
import { heroWords } from "@/lib/hero-words";

// El experimento de la portada con tres botones (estudiantes, profesores y Laboratorio). Desde
// el 2026-12-10 es la portada real (/); aquí queda con su historia, como el resto del laboratorio.
export const metadata: Metadata = {
  title: "Portada para estudiantes y profesores · Laboratorio · Renshi",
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
  return <LandingAudiences item={item} {...heroWords()} noteTerms={lesson?.noteTerms} />;
}
