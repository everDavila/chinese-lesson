import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { RadioLab } from "@/components/lab/radio-lab";
import { StudentShell } from "@/components/student/student-shell";
import { redirect } from "@/i18n/navigation";
import { requireProfile } from "@/lib/guard";
import { EPISODE_FAMILIA, episodeItems, episodeMessage } from "@/lib/radio-episodes";
import { isUnlocked, levelItems, levelMessage, radioLevel } from "@/lib/radio-levels";
import { getRadioStars } from "@/lib/student-games";
import characters from "../../../../../../data/characters.json";

// Un nivel del camino de La radio. Si no está abierto (falta la estrella del anterior), vuelve al camino.
export const metadata: Metadata = {
  title: "La radio de Xiaomo · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/juegos/radio/[nivel]">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Level params={params} />
    </Suspense>
  );
}

async function Level({ params }: { params: PageProps<"/[locale]/juegos/radio/[nivel]">["params"] }) {
  const { locale, nivel } = await params;
  setRequestLocale(locale);
  const n = /^[1-9]$/.test(nivel) ? Number(nivel) : 0;
  const level = radioLevel(n);
  if (!level) notFound();
  const profile = await requireProfile();
  const stars = await getRadioStars().catch(() => new Map<number, number>());
  if (!isUnlocked(n, stars)) return redirect({ href: "/juegos/radio", locale });
  const t = await getTranslations("Games.path");
  const all = episodeItems(EPISODE_FAMILIA, characters as Record<string, { pinyin: string[] }>);
  const items = levelItems(level, all);
  return (
    <StudentShell name={profile.displayName}>
      <RadioLab
        items={items}
        message={levelMessage(episodeMessage(EPISODE_FAMILIA), items)}
        path={{ level, title: t(`levels.${n}.title`), what: t(`levels.${n}.what`), bestStars: stars.get(n) ?? 0, backHref: "/juegos/radio" }}
      />
    </StudentShell>
  );
}
