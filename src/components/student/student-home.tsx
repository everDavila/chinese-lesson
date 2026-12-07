import { PenLine, RotateCcw } from "lucide-react";
import type { DueWord, StudentStats } from "@/lib/student-stats";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS, type Streak } from "@/lib/student-progress";
import type { ThemeProgress } from "@/lib/student-practice";
import { Xiaomo } from "@/components/mascot";
import { ContinueCard } from "./continue-card";
import { DailyGoal } from "./daily-goal";
import { StudentShell } from "./student-shell";
import { WeekStreak } from "./week-streak";

// Inicio del alumno: el resumen del día (racha, meta, qué repasar y cuánto sabe).
// El progreso detallado, las favoritas y los datos viven en «Perfil»
// (student-profile.tsx), para que el inicio quepa en una pantalla y poco más.
export async function StudentHome({
  name,
  stats,
  dueCards,
  dueWrite,
  streak,
  themes,
}: {
  name: string;
  stats: StudentStats;
  dueCards: DueWord[];
  dueWrite: DueWord[];
  streak: Streak;
  themes: ThemeProgress[];
}) {
  const t = await getTranslations("StudentWorkspace");
  return (
    <StudentShell name={name}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold">{t("greeting", { name })}</h1>
            <p className="mt-1 text-muted-foreground">{t("intro")}</p>
          </div>
          <Xiaomo expression="greeting" animation="greet" size={96} eager className="shrink-0" />
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <WeekStreak streak={streak} />
          <DailyGoal todayMs={streak.todayMs} goalMinutes={streak.goalMinutes ?? DEFAULT_GOAL_MINUTES} options={GOAL_OPTIONS} />
        </div>

        <ContinueCard themes={themes} />

        <section aria-labelledby="review-title" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><RotateCcw className="size-6" aria-hidden /></span>
            <div className="min-w-48 flex-1">
              <h2 id="review-title" className="text-lg font-semibold">{t("reviewTitle")}</h2>
              {dueCards.length + dueWrite.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("reviewNone")}</p>
              ) : (
                <>
                  {dueCards.length > 0 && <p className="text-sm text-muted-foreground">{t("reviewDueCards", { n: dueCards.length })}</p>}
                  {dueWrite.length > 0 && <p className="text-sm text-muted-foreground">{t("reviewDueWrite", { n: dueWrite.length })}</p>}
                  <p lang="zh-Hans" className="mt-2 font-hanzi text-2xl tracking-wider">
                    {[...new Map([...dueCards, ...dueWrite].map((w) => [w.senseId, w.hanzi])).values()].slice(0, 6).join(" ")}
                  </p>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {dueCards.length > 0 && <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants())}>{t("reviewCtaCards")}</Link>}
              {dueWrite.length > 0 && <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ variant: dueCards.length > 0 ? "outline" : "default" }))}>{t("reviewCtaWrite")}</Link>}
            </div>
          </div>
        </section>

        <section aria-labelledby="practice-title" className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><PenLine className="size-6" aria-hidden /></span>
            <div className="min-w-48 flex-1">
              <h2 id="practice-title" className="text-lg font-semibold">{t("practiceTitle")}</h2>
              <p className="text-sm text-muted-foreground">{t("practiceHint")}</p>
            </div>
            <Link href="/estudiante" className={cn(buttonVariants())}>{t("practiceCta")}</Link>
          </div>
        </section>

        <section aria-labelledby="memory-title" className="space-y-3">
          <h2 id="memory-title" className="sr-only">{t("memoryTitle")}</h2>
          <dl className="grid grid-cols-2 gap-3">
            <Stat label={t("statKnown")} value={String(stats.wordsKnown)} />
            <Stat label={t("memoryDue")} value={String(dueCards.length + dueWrite.length)} />
          </dl>
          {stats.hardCount > 0 && (
            <Link href="/estudiante?repaso=dificiles" className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-dashed border-border px-4 py-3 text-sm transition-colors hover:bg-muted">
              <span>{t("weakHint", { n: stats.hardCount })}</span>
              <span className="font-medium text-primary">{t("weakCta")}</span>
            </Link>
          )}
        </section>
      </main>
    </StudentShell>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}
