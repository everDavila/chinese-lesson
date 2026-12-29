import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { RadioPath } from "@/components/juegos/radio-path";
import { StudentShell } from "@/components/student/student-shell";
import { requireProfile } from "@/lib/guard";
import { getRadioStars } from "@/lib/student-games";

// El camino de «La radio de Xiaomo»: nueve niveles de más fácil a más difícil (maqueta validada).
export const metadata: Metadata = {
  title: "La radio de Xiaomo · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/juegos/radio">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Path params={params} />
    </Suspense>
  );
}

async function Path({ params }: { params: PageProps<"/[locale]/juegos/radio">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  // Si la tabla no responde, el camino sigue con solo el primer nivel abierto y avisa.
  const { stars, unavailable } = await getRadioStars().then(
    (stars) => ({ stars, unavailable: false }),
    () => ({ stars: new Map<number, number>(), unavailable: true }),
  );
  return (
    <StudentShell name={profile.displayName}>
      <RadioPath stars={Object.fromEntries(stars)} unavailable={unavailable} />
    </StudentShell>
  );
}
