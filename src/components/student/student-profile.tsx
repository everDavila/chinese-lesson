import { Download, Heart, LogOut, TrendingUp, TriangleAlert } from "lucide-react";
import type { StudentStats } from "@/lib/student-stats";
import { getLocale, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { signOut } from "@/actions/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { LevelProgress } from "@/lib/student-progress";
import { EmptyState } from "@/components/empty-state";
import { LevelProgressList } from "./level-progress";
import { ProjectionCard } from "./projection-card";
import { MasteryStars } from "./mastery-stars";
import { StudentShell } from "./student-shell";
import { ToneCurves } from "./tone-curves";

// Perfil del alumno: lo que antes llenaba el inicio. Progreso y lo que le cuesta,
// favoritas, avance por nivel HSK con su proyección y la exportación de sus datos.
export async function StudentProfile({
  name,
  stats,
  levels,
  favorites,
  favoriteSentences,
  firstSeen,
}: {
  name: string;
  stats: StudentStats;
  levels: LevelProgress[];
  favorites: number;
  favoriteSentences: number;
  firstSeen: string[];
}) {
  const t = await getTranslations("StudentWorkspace");
  const tc = await getTranslations("Common");
  const locale = await getLocale();
  const exportHref = `${locale === routing.defaultLocale ? "" : `/${locale}`}/estudiante/exportar`;
  const minutes = Math.round(stats.weekActiveMs / 60_000);
  return (
    <StudentShell name={name}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
        <header>
          <h1 className="text-3xl font-semibold">{name}</h1>
          <p className="mt-1 text-muted-foreground">{t("role")}</p>
        </header>

        <section aria-labelledby="progress-title" className="space-y-4">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-1 size-5 text-primary" aria-hidden />
            <div>
              <h2 id="progress-title" className="text-lg font-semibold">{t("progressTitle")}</h2>
              {stats.wordsPracticed > 0 && <p className="text-sm text-muted-foreground">{t("progressHint")}</p>}
            </div>
          </div>
          {stats.wordsPracticed > 0 && (
            <>
              <dl className="grid grid-cols-2 gap-3">
                {stats.accuracy.map((a) => (
                  <Stat
                    key={a.skill}
                    label={t(a.skill === "write" ? "accuracyWrite" : "accuracyRecognize")}
                    value={a.percent === null ? t("accuracyNone") : `${a.percent} %`}
                    hint={a.percent === null ? undefined : a.attempts < FEW_ATTEMPTS ? t("accuracyFew", { n: a.attempts }) : t("accuracyOf", { n: a.attempts })}
                    few={a.percent !== null && a.attempts < FEW_ATTEMPTS}
                  />
                ))}
              </dl>
              {stats.hard.length > 0 ? (
                <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <TriangleAlert className="size-5 text-primary" aria-hidden />
                  <div className="min-w-48 flex-1">
                    <h3 className="font-semibold">{t("weakTitle")}</h3>
                    <p className="text-sm text-muted-foreground">{t("weakHint", { n: stats.hardCount })}</p>
                  </div>
                  <Link href="/estudiante?repaso=dificiles" className={cn(buttonVariants({ variant: "outline" }))}>{t("weakCta")}</Link>
                </div>
                <ul className="overflow-hidden rounded-xl border border-border bg-card">
                  {stats.hard.map((w) => (
                    <li key={w.senseId} className="flex flex-wrap items-center gap-3 border-b border-border p-3 last:border-b-0">
                      <span lang="zh-Hans" className="font-hanzi text-3xl">{w.hanzi}</span>
                      <span className="min-w-40 flex-1">
                        <span lang="zh-Latn" className="block text-sm text-muted-foreground">{w.pinyin}</span>
                        <ToneCurves pinyin={w.pinyin} className="mt-0.5" />
                        <span className="block truncate">{w.meaningEs}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <MasteryStars stars={w.stars} />
                        <span className="text-sm text-muted-foreground">{t("hardMeta", { wrong: w.wrong, attempts: w.attempts })}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                </div>
              ) : (
                <EmptyState>{t("hardNone")}</EmptyState>
              )}
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label={t("statTime")} value={t("minutes", { n: minutes })} />
                <Stat label={t("statAttempts")} value={String(stats.weekAttempts)} />
                <Stat label={t("statPracticed")} value={String(stats.wordsPracticed)} />
                <Stat label={t("statKnown")} value={String(stats.wordsKnown)} />
              </dl>
            </>
          )}
          {stats.wordsPracticed === 0 && <EmptyState>{t("progressEmpty")}</EmptyState>}
        </section>

        <section aria-labelledby="fav-title" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><Heart className="size-6" aria-hidden /></span>
            <div className="min-w-48 flex-1">
              <h2 id="fav-title" className="text-lg font-semibold">{t("favTitle")}</h2>
              <p className="text-sm text-muted-foreground">{favorites ? t("favCount", { n: favorites }) : t("favNone")}</p>
            </div>
            {favorites > 0 && <Link href="/estudiante?repaso=favoritas" className={cn(buttonVariants({ variant: "outline" }))}>{t("favCta")}</Link>}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-border pt-4">
            <p className="min-w-48 flex-1 text-sm text-muted-foreground">{favoriteSentences ? t("favSentencesCount", { n: favoriteSentences }) : t("favSentencesNone")}</p>
            {favoriteSentences > 0 && <Link href="/estudiante/frases" className={cn(buttonVariants({ variant: "outline" }))}>{t("favSentencesCta")}</Link>}
          </div>
        </section>

        <section aria-labelledby="levels-title" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="levels-title" className="text-lg font-semibold">{t("levelsTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("levelsHint")}</p>
            </div>
            <Link href="/estudiante/progreso" className={cn(buttonVariants({ variant: "outline" }))}>{t("trackerCta")}</Link>
          </div>
          <LevelProgressList levels={levels} />
        </section>

        <ProjectionCard firstSeen={firstSeen} levels={levels} />

        <section aria-labelledby="data-title" className="flex flex-wrap items-center gap-4 border-t border-border pt-6">
          <div className="min-w-48 flex-1">
            <h2 id="data-title" className="text-lg font-semibold">{t("dataTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("dataHint")}</p>
          </div>
          <a href={exportHref} download className={cn(buttonVariants({ variant: "outline" }))}><Download aria-hidden /> {t("dataExport")}</a>
        </section>

        <form action={signOut} className="border-t border-border pt-6 sm:hidden">
          <Button type="submit" variant="outline" className="w-full">
            <LogOut aria-hidden /> {tc("signOut")}
          </Button>
        </form>
      </main>
    </StudentShell>
  );
}

// Con menos intentos que esto, el porcentaje engaña (1 acierto de 1 = «100 %»): se
// atenúa y la muestra se escribe con peso, no en letra chica.
const FEW_ATTEMPTS = 5;

function Stat({ label, value, hint, few }: { label: string; value: string; hint?: string; few?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", few && "text-muted-foreground")}>{value}</dd>
      {hint && <dd className={cn("text-sm", few ? "font-medium" : "text-muted-foreground")}>{hint}</dd>}
    </div>
  );
}
