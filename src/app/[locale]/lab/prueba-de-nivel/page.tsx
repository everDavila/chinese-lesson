import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { PlacementTest } from "@/components/lab/placement-test";
import { getClassSettings } from "@/lib/class-data";
import { seededRng } from "@/lib/pairing";
import { buildBank } from "@/lib/placement";
import { placementWords } from "@/lib/placement-data";
import { createClient } from "@/lib/supabase/server";

// Piloto de «Prueba de nivel» (BRIEF-PRUEBA-DE-NIVEL.md): escalera de HSK 1 a 3 con palabras, sin IA. Cada
// carga baraja otro banco. Con sesión, el resultado se puede guardar como nivel de partida de «Clase de hoy».
export const metadata: Metadata = {
  title: "Prueba de nivel · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/prueba-de-nivel">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Lab />
      </Suspense>
      <LabHistory slug="prueba-de-nivel" />
    </>
  );
}

async function Lab() {
  // Depende de la sesión y baraja en cada visita: no se puede preparar antes.
  await connection();
  const seed = randomInt(2 ** 30);
  const bank = buildBank(placementWords(), seededRng(seed));
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const currentLevel = signedIn ? (await getClassSettings().catch(() => null))?.startLevel ?? null : null;
  return <PlacementTest key={seed} lab bank={bank} signedIn={signedIn} currentLevel={currentLevel} />;
}
