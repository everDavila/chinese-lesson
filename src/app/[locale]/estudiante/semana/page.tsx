import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { StudentShell } from "@/components/student/student-shell";
import { WeekSummary } from "@/components/student/week-summary";
import { requireProfile } from "@/lib/guard";
import { getWeek, requestedWeek } from "@/lib/student-week";

// «Resumen semanal» (BRIEF-RESUMEN-SEMANAL.md): se llega desde «Tu ritmo», en Inicio. ?semana=AAAA-MM-DD,
// cualquier día de una semana cerrada. Solo lee. El ejemplo con datos inventados se queda en /lab.
export const metadata: Metadata = {
  title: "Tu semana · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/estudiante/semana">) {
  return (
    <Suspense fallback={<main className="min-h-[70vh] flex-1" aria-busy />}>
      <Week params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Week({ params, searchParams }: PageProps<"/[locale]/estudiante/semana">) {
  const { locale } = await params;
  setRequestLocale(locale);
  await connection();
  const profile = await requireProfile("/estudiante/semana");
  const { semana } = await searchParams;
  const week = await getWeek(requestedWeek(typeof semana === "string" ? semana : undefined)).catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : "Resumen semanal");
    return null;
  });
  return (
    <StudentShell name={profile.displayName}>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-6">
        {week ? <WeekSummary week={week} path="/estudiante/semana" /> : <p role="alert">No se pudo leer tu semana. Vuelve a cargar la página.</p>}
      </main>
    </StudentShell>
  );
}
