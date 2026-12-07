import { RotateCcw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Xiaomo } from "@/components/mascot";
import { Link } from "@/i18n/navigation";
import type { DueWord, StudentStats } from "@/lib/student-stats";
import { cn } from "@/lib/utils";

// La franja de arriba de «Practicar»: lo que toca repasar hoy, con el botón que
// lo arranca, y el atajo a las palabras que más le cuestan. Si no hay nada
// vencido se apaga y deja el protagonismo a las tarjetas de ejercicio.
export async function PracticeMemory({ stats, dueCards, dueWrite }: { stats: StudentStats; dueCards: DueWord[]; dueWrite: DueWord[] }) {
  const t = await getTranslations("StudentWorkspace");
  const due = dueCards.length + dueWrite.length;
  const preview = [...new Map([...dueCards, ...dueWrite].map((w) => [w.senseId, w.hanzi])).values()].slice(0, 4).join(" ");
  const hardLink = stats.hard.length > 0 && (
    <Link href="/estudiante?repaso=dificiles" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">{t("weakCta")}</Link>
  );

  if (due === 0) {
    return (
      <section aria-labelledby="memory-title" className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-border bg-card p-5">
        <Xiaomo expression="happy" size={72} animation="appear" className="shrink-0" />
        <div className="min-w-48 flex-1">
          <h2 id="memory-title" className="font-display text-lg font-semibold">{t("reviewUpToDate")}</h2>
          <p className="text-sm text-muted-foreground">{t("reviewNone")}</p>
        </div>
        {hardLink}
      </section>
    );
  }

  return (
    <section aria-labelledby="memory-title" className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-2xl border border-primary/35 border-l-[5px] border-l-primary bg-linear-to-r from-primary/15 to-card to-65% p-5">
      <Xiaomo expression="encouraging" size={80} animation="appear" className="shrink-0" />
      <dl className="flex gap-5">
        <div>
          <dd className="text-4xl leading-none font-semibold tabular-nums">{due}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">{t("memoryDue")}</dt>
        </div>
        <div>
          <dd className="text-4xl leading-none font-semibold tabular-nums">{stats.wordsKnown}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">{t("statKnown")}</dt>
        </div>
      </dl>
      <div className="min-w-40 flex-1">
        <h2 id="memory-title" className="font-display text-lg font-semibold">{t("memoryToday")}</h2>
        {preview && <p lang="zh-Hans" aria-hidden className="font-hanzi text-2xl tracking-[0.2em] text-gold">{preview}</p>}
        {hardLink && <div className="mt-1">{hardLink}</div>}
      </div>
      <div className="flex w-full flex-wrap gap-2 md:ml-auto md:w-auto">
        {dueCards.length > 0 && (
          <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "h-12 w-full sm:w-auto")}><RotateCcw aria-hidden /> {t("reviewCtaCards")}</Link>
        )}
        {dueWrite.length > 0 && (
          <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "h-12 w-full sm:w-auto")}>{t("reviewCtaWrite")}</Link>
        )}
      </div>
    </section>
  );
}
