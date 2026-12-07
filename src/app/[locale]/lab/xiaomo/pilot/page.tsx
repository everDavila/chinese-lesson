import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ListeningGame } from "@/components/student/listening-game";
import { PairingGame } from "@/components/student/pairing-game";
import { StudyCard } from "@/components/student/study-card";
import { StudySheet } from "@/components/student/study-sheet";
import { TonePractice } from "@/components/student/tone-practice";
import { getDemoLesson } from "@/lib/demo-lesson";

// Banco de pruebas del piloto v0.9: las pantallas REALES de práctica con la lección de
// ejemplo y sin sesión (signedIn = false: no guardan nada ni llaman a la base). Sirve para
// ver y probar la pantalla de resultados con Xiaomo sin necesitar una cuenta de alumno.
// ?p=tarjeta | ficha | parejas | oir | tonos
export const metadata: Metadata = {
  title: "Xiaomo · pantallas piloto · prueba · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/lab/xiaomo/pilot">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Pilot params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Pilot({ params, searchParams }: Pick<PageProps<"/[locale]/lab/xiaomo/pilot">, "params" | "searchParams">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { p } = await searchParams;
  const lesson = await getDemoLesson();
  if (!lesson) notFound();
  switch (p) {
    case "ficha": return <StudySheet lesson={lesson} />;
    case "parejas": return <PairingGame lesson={lesson} />;
    case "oir": return <ListeningGame lesson={lesson} />;
    case "tonos": return <TonePractice lesson={lesson} />;
    default: return <StudyCard lesson={lesson} />;
  }
}
