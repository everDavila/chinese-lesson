import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { StudentProfile } from "@/components/student/student-profile";
import { requireProfile } from "@/lib/guard";
import { getBookmarkIds, getFirstSeenDays, getLevelProgress, getSentenceBookmarkIds } from "@/lib/student-progress";
import { getStudentStats } from "@/lib/student-stats";

export const metadata: Metadata = {
  title: "Perfil · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/estudiante/perfil">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Profile params={params} />
    </Suspense>
  );
}

async function Profile({ params }: { params: PageProps<"/[locale]/estudiante/perfil">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const [stats, levels, bookmarks, sentenceBookmarks, firstSeen] = await Promise.all([
    getStudentStats(),
    getLevelProgress("recognize"),
    getBookmarkIds(),
    getSentenceBookmarkIds(),
    getFirstSeenDays(),
  ]);
  return <StudentProfile name={profile.displayName} stats={stats} levels={levels} favorites={bookmarks.length} favoriteSentences={sentenceBookmarks.length} firstSeen={firstSeen} />;
}
