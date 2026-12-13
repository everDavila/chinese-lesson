import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { GamesHome, type CollectionSummary } from "@/components/juegos/games-home";
import { StudentShell } from "@/components/student/student-shell";
import { nextBadge, tally } from "@/lib/badges";
import { requireProfile } from "@/lib/guard";
import { getStudentBadges } from "@/lib/student-badges";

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
  // Si las insignias no cargan, la portada sigue y avisa solo ese bloque.
  const collection: CollectionSummary = await getStudentBadges().then(
    (b) => {
      const next = nextBadge(b.mastery);
      const icon = next ? b.themes.get(next.id)?.icon : undefined;
      return { ...tally([...b.mastery, ...b.streak, ...b.skill]), next: next && icon ? { ...next, icon } : null };
    },
    () => null,
  );
  return (
    <StudentShell name={profile.displayName}>
      <GamesHome collection={collection} />
    </StudentShell>
  );
}
