import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { PlacementTest } from "@/components/lab/placement-test";
import { StudentShell } from "@/components/student/student-shell";
import { getClassSettings } from "@/lib/class-data";
import { requireProfile } from "@/lib/guard";
import { seededRng } from "@/lib/pairing";
import { buildBank } from "@/lib/placement";
import { placementWords } from "@/lib/placement-data";

// «Prueba de nivel» para quien no sabe por dónde empezar (BRIEF-PRUEBA-DE-NIVEL.md). Se llega desde Inicio y,
// al aceptar el nivel, se vuelve allí con la clase armada.
export const metadata: Metadata = {
  title: "Prueba de nivel · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/estudiante/prueba-de-nivel">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Test params={params} />
    </Suspense>
  );
}

async function Test({ params }: { params: PageProps<"/[locale]/estudiante/prueba-de-nivel">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  // Baraja otro banco en cada visita: no se puede preparar antes.
  await connection();
  const profile = await requireProfile();
  const seed = randomInt(2 ** 30);
  const settings = await getClassSettings().catch(() => null);
  return (
    <StudentShell name={profile.displayName}>
      <PlacementTest key={seed} bank={buildBank(placementWords(), seededRng(seed))} signedIn currentLevel={settings?.startLevel ?? null} />
    </StudentShell>
  );
}
