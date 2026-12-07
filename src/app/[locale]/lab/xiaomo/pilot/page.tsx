import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { EmptyState } from "@/components/empty-state";
import { Empty } from "@/components/manage/shell";
import { CardBack } from "@/components/present/card-back";
import { ListeningGame } from "@/components/student/listening-game";
import { PairingGame } from "@/components/student/pairing-game";
import { StudyCard } from "@/components/student/study-card";
import { StudySheet } from "@/components/student/study-sheet";
import { TonePractice } from "@/components/student/tone-practice";
import { getDemoLesson } from "@/lib/demo-lesson";

// Banco de pruebas del piloto v0.9: las pantallas REALES de práctica con la lección de
// ejemplo y sin sesión (signedIn = false: no guardan nada ni llaman a la base). Sirve para
// ver y probar la pantalla de resultados con Xiaomo sin necesitar una cuenta de alumno.
// ?p=tarjeta | ficha | parejas | oir | tonos | cultura | vacio-alumno | vacio-docente
// parejas, oir y tonos incluyen su FeedbackPanel (correcto/incorrecto de Xiaomo); cultura muestra
// el reverso con una nota cultural de ejemplo (si la lección no trae ninguna se le inventa una aquí).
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
    case "cultura": {
      const base = lesson.items.find((i) => i.word.culturalNote) ?? lesson.items[0];
      const item = base.word.culturalNote ? base : { ...base, word: { ...base.word, culturalNote: { es: "Nota cultural de ejemplo para probar la aparición de Xiaomo.", en: "Sample cultural note to test Xiaomo's appearance." } } };
      return (
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
          <CardBack mascot item={item} showPinyin showTranslations={false} lang="es" noteTerms={lesson.noteTerms} />
        </main>
      );
    }
    case "vacio-alumno": return <main className="mx-auto w-full max-w-md flex-1 px-4 py-8"><EmptyState>Todavía no hay palabras difíciles. Cuando practiques, las que cuesten aparecerán aquí.</EmptyState></main>;
    case "vacio-docente": return <main className="mx-auto w-full max-w-md flex-1 px-4 py-8"><Empty mascot>Aún no tienes lecciones propias. Copia una colección o crea una.</Empty></main>;
    default: return <StudyCard lesson={lesson} />;
  }
}
