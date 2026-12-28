import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { MockExam } from "@/components/student/mock-exam";
import type { Exam } from "@/lib/mock-exam";
import { createClient } from "@/lib/supabase/server";
import piloto from "../../../../../contenido/simulacro/piloto.json";

// Piloto del simulacro de HSK 3 (BRIEF-SIMULACRO.md): 35 preguntas con el formato del examen nuevo, a la mitad.
// En la base no guarda nada; el avance queda en el navegador. La sesión solo hace falta para revisar las dos frases.
export const metadata: Metadata = {
  title: "Simulacro de HSK 3 · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/simulacro">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <ExamPage />
      </Suspense>
      <LabHistory slug="simulacro" />
    </>
  );
}

async function ExamPage() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return <MockExam exam={piloto as unknown as Exam} signedIn={Boolean(data?.claims.sub)} />;
}
