import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CollectionView } from "@/components/juegos/collection-view";
import { StudentShell } from "@/components/student/student-shell";
import { requireProfile } from "@/lib/guard";
import { getStudentBadges, type StudentBadges } from "@/lib/student-badges";

// «Mi colección»: todas las insignias con los huecos visibles (BRIEF-JUEGOS-RENSHI.md).
export const metadata: Metadata = {
  title: "Mi colección · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/juegos/coleccion">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Collection params={params} />
    </Suspense>
  );
}

async function Collection({ params }: { params: PageProps<"/[locale]/juegos/coleccion">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const badges: StudentBadges | null = await getStudentBadges().catch(() => null);
  return (
    <StudentShell name={profile.displayName}>
      <CollectionView badges={badges} />
    </StudentShell>
  );
}
