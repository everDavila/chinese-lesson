import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { GamesHome } from "@/components/juegos/games-home";
import { StudentShell } from "@/components/student/student-shell";
import { requireProfile } from "@/lib/guard";

// Portada de la sección Juegos (BRIEF-JUEGOS-RENSHI.md). Primer corte: lista los juegos y
// enlaza a su piloto en /lab. Mi colección e insignias son el siguiente paso (derivadas de
// student_events, sin tabla nueva). Los juegos no alimentan el repaso espaciado.
export const metadata: Metadata = {
  title: "Juegos · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/juegos">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Games params={params} />
    </Suspense>
  );
}

async function Games({ params }: { params: PageProps<"/[locale]/juegos">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  return (
    <StudentShell name={profile.displayName}>
      <GamesHome />
    </StudentShell>
  );
}
