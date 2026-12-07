import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { DueWord, StudentStats } from "@/lib/student-stats";
import { cn } from "@/lib/utils";
import { ToneText } from "./tone-text";

// Lo que se ve al entrar en «Practicar», antes de elegir ejercicio: cuánto sabe
// el alumno, cuánto le toca repasar (con un botón que lo arranca) y las palabras
// que más le cuestan.
export async function PracticeMemory({ stats, dueCards, dueWrite }: { stats: StudentStats; dueCards: DueWord[]; dueWrite: DueWord[] }) {
  const t = await getTranslations("StudentWorkspace");
  const due = dueCards.length + dueWrite.length;
  const preview = [...new Map([...dueCards, ...dueWrite].map((w) => [w.senseId, w.hanzi])).values()].slice(0, 4).join(" ");
  return (
    <div className="space-y-4">
      <section aria-labelledby="memory-title" className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="min-w-48 flex-1">
            <h2 id="memory-title" className="text-sm font-medium text-muted-foreground">{t("memoryTitle")}</h2>
            <dl className="mt-2 flex gap-8">
              <div>
                <dd className="text-3xl font-semibold tabular-nums">{stats.wordsKnown}</dd>
                <dt className="text-sm text-muted-foreground">{t("statKnown")}</dt>
              </div>
              <div>
                <dd className={cn("text-3xl font-semibold tabular-nums", due > 0 && "text-destructive")}>{due}</dd>
                <dt className="text-sm text-muted-foreground">{t("memoryDue")}</dt>
              </div>
            </dl>
          </div>
          {preview && <p lang="zh-Hans" className="font-hanzi text-2xl tracking-wider text-primary" aria-hidden>{preview}</p>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {dueCards.length > 0 ? (
            <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}><RotateCcw aria-hidden /> {t("reviewCtaCards")}</Link>
          ) : null}
          {dueWrite.length > 0 ? (
            <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "w-full sm:w-auto")}>{t("reviewCtaWrite")}</Link>
          ) : null}
          {due === 0 && <p className="text-sm text-muted-foreground">{t("reviewNone")}</p>}
        </div>
      </section>

      {stats.hard.length > 0 && (
        <section aria-labelledby="hard-title" className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="hard-title" className="text-sm font-medium text-muted-foreground">{t("weakTitle")}</h2>
            <Link href="/estudiante?repaso=dificiles" className="text-sm font-medium text-primary hover:underline">{t("weakCta")}</Link>
          </div>
          <ul className="overflow-hidden rounded-xl border border-border bg-card">
            {stats.hard.slice(0, 3).map((w) => (
              <li key={w.senseId} className="flex items-center gap-4 border-b border-border p-3 last:border-b-0">
                <span lang="zh-Hans" className="w-20 shrink-0 font-hanzi text-2xl">{w.hanzi}</span>
                <span className="min-w-0 flex-1">
                  <ToneText pinyin={w.pinyin} colored className="block text-sm" />
                  <span className="block truncate">{w.meaningEs}</span>
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{t("hardMeta", { wrong: w.wrong, attempts: w.attempts })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
