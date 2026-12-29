import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BackButton } from "@/components/back-button";
import { AccuracyRow, FEW_ATTEMPTS } from "@/components/student/profile-blocks";
import { MasteryStars } from "@/components/student/mastery-stars";
import { Struggles } from "@/components/student/struggles";
import { StudentShell } from "@/components/student/student-shell";
import { ToneCurves } from "@/components/student/tone-curves";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireProfile } from "@/lib/guard";
import { getStudentStats } from "@/lib/student-stats";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Diagnóstico · Renshi",
  robots: { index: false },
};

// Vista secundaria de «Sigue mejorando»: la lista completa de palabras difíciles y el acierto
// por habilidad, que no caben (ni deben) en el resumen de Perfil.
const ALL_HARD = 500;
const BACK = "/estudiante/perfil";

export default function Page({ params }: PageProps<"/[locale]/estudiante/perfil/diagnostico">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Diagnostic params={params} />
    </Suspense>
  );
}

async function Diagnostic({ params }: { params: PageProps<"/[locale]/estudiante/perfil/diagnostico">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const t = await getTranslations("StudentWorkspace");
  const stats = await getStudentStats(ALL_HARD);
  return (
    <StudentShell name={profile.displayName}>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
        <header className="space-y-1">
          <BackButton fallback={BACK} label={t("pfDiagBack")} />
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">{t("pfDiagTitle")}</h1>
          <p className="text-muted-foreground">{t("pfDiagIntro")}</p>
        </header>

        <Struggles />

        {stats.wordsPracticed === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("pfDiagEmpty")}</p>
        ) : (
          <>
            <section aria-labelledby="diag-acc" className="learn-panel profile-panel profile-copper rounded-3xl p-5">
              <h2 id="diag-acc" className="font-display text-2xl font-semibold">{t("pfAccTitle")}</h2>
              <ul className="mt-4 space-y-4">{stats.accuracy.map((a) => <AccuracyRow key={a.skill} a={a} />)}</ul>
              <p className="mt-3 text-xs text-muted-foreground">{t("pfAccExplain")}</p>
            </section>

            <section aria-labelledby="diag-hard" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="diag-hard" className="font-display text-2xl font-semibold">{t("pfDiagWords")} <span className="text-base font-normal text-muted-foreground tabular-nums">({stats.hardCount})</span></h2>
                {stats.hardCount > 0 && (
                  <Link href="/estudiante?repaso=dificiles" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>{t("pfPracticeHard")}</Link>
                )}
              </div>
              {stats.hard.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("pfHardNone")}</p>
              ) : (
                <ul className="overflow-hidden rounded-2xl border border-border bg-card">
                  {stats.hard.map((w) => (
                    <li key={w.senseId} className="border-b border-border last:border-b-0">
                      <Link href={`/estudiante/palabra/${w.senseId}?volver=${encodeURIComponent("/estudiante/perfil/diagnostico")}`} className="flex flex-wrap items-center gap-3 p-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                        <span lang="zh-Hans" className="font-hanzi text-3xl">{w.hanzi}</span>
                        <span className="min-w-40 flex-1">
                          <span lang="zh-Latn" className="block text-sm text-muted-foreground">{w.pinyin}</span>
                          <ToneCurves pinyin={w.pinyin} className="mt-0.5" />
                          <span className="block truncate">{w.meaningEs}</span>
                        </span>
                        <span className="flex w-full flex-col items-start gap-1 text-sm text-muted-foreground sm:w-auto sm:items-end">
                          <MasteryStars stars={w.stars} />
                          <span className={cn(w.attempts < FEW_ATTEMPTS && "italic")}>{t("hardMeta", { wrong: w.wrong, attempts: w.attempts })}</span>
                          {w.mistakes > 0 && <span>{t("pfDiagMistakes", { n: w.mistakes })}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </StudentShell>
  );
}
