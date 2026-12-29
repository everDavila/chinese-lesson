import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { StudentProfile } from "@/components/student/student-profile";
import { settle } from "@/components/student/profile-blocks";
import { requireProfile } from "@/lib/guard";
import { parsePeriod } from "@/lib/student-activity";
import { getActivity, getBookmarkIds, getFirstSeenDays, getLevelProgress, getSentenceBookmarkIds, getStreak } from "@/lib/student-progress";
import { getStudentStats } from "@/lib/student-stats";

export const metadata: Metadata = {
  title: "Perfil · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/estudiante/perfil">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: { params: PageProps<"/[locale]/estudiante/perfil">["params"]; searchParams: PageProps<"/[locale]/estudiante/perfil">["searchParams"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const sp = await searchParams;
  const period = parsePeriod(typeof sp.ritmo === "string" ? sp.ritmo : undefined);
  return (
    <StudentProfile
      name={profile.displayName}
      period={period}
      stats={settle(getStudentStats())}
      streak={settle(getStreak())}
      activity={settle(getActivity(period))}
      levels={settle(getLevelProgress("recognize"))}
      firstSeen={settle(getFirstSeenDays())}
      saved={settle(Promise.all([getBookmarkIds(), getSentenceBookmarkIds()]).then(([w, s]) => ({ words: w.length, sentences: s.length })))}
    />
  );
}
