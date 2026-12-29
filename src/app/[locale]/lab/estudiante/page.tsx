import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { WriteGame } from "@/components/student/write-game";
import { getDemoLesson } from "@/lib/demo-lesson";

// «Escribir» con las palabras de la lección de ejemplo. Sin cuenta ni base propia: el
// avance queda en el dispositivo. Enlazada desde el índice del laboratorio.
export const metadata: Metadata = {
  title: "Tarjeta del alumno · prueba · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/lab/estudiante">) {
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Student params={params} />
      </Suspense>
      <Suspense>
        <History params={params} />
      </Suspense>
    </>
  );
}

async function Student({ params }: { params: PageProps<"/[locale]/lab/estudiante">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const lesson = await getDemoLesson();
  if (!lesson) notFound();
  return <WriteGame lesson={lesson} />;
}

async function History({ params }: { params: PageProps<"/[locale]/lab/estudiante">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LabHistory slug="estudiante" />;
}
