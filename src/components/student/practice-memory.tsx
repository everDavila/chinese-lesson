import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Xiaomo } from "@/components/mascot";
import { Link } from "@/i18n/navigation";
import type { DueWord, StudentStats } from "@/lib/student-stats";
import { cn } from "@/lib/utils";

// La franja de arriba de «Practicar»: lo que toca repasar hoy, con los botones que
// lo arrancan, y a Xiaomo con presencia. Es una pregunta, no un panel de cifras.
// Si no hay nada vencido, Xiaomo celebra y la franja deja el protagonismo a las
// tarjetas de ejercicio. «Lo que más te cuesta» queda como enlace discreto.
export async function PracticeMemory({ stats, dueCards, dueWrite }: { stats: StudentStats; dueCards: DueWord[]; dueWrite: DueWord[] }) {
  const t = await getTranslations("StudentWorkspace");
  const due = dueCards.length + dueWrite.length;
  const hardLink = stats.hard.length > 0 && (
    <Link href="/estudiante?repaso=dificiles" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">{t("weakCta")}</Link>
  );
  const eyebrow = "text-sm tracking-widest text-muted-foreground uppercase";
  const shell = "flex items-center justify-between gap-2 overflow-hidden rounded-2xl border border-gold/30 bg-[color-mix(in_srgb,var(--gold)_8%,var(--card))] py-5 pr-3 pl-6 sm:pr-6";
  // Xiaomo: grande en escritorio, más pequeño en móvil; sale un poco del marco para que no quede encajonado.
  const mascot = (pose: "encouraging" | "happy") => <Xiaomo expression={pose} size={208} animation="appear" className="-my-4 size-28 shrink-0 sm:size-44 lg:size-52" />;

  if (due === 0) {
    return (
      <section aria-labelledby="memory-title" className={shell}>
        <div className="min-w-0">
          <p className={eyebrow}>{t("memoryToday")}</p>
          <h2 id="memory-title" className="mt-1 font-display text-2xl font-semibold text-gold">{t("reviewUpToDate")}</h2>
          <p className="mt-2 text-muted-foreground">{t("reviewNone")}</p>
          {hardLink && <div className="mt-1">{hardLink}</div>}
        </div>
        {mascot("happy")}
      </section>
    );
  }

  return (
    <section aria-labelledby="memory-title" className={shell}>
      <div className="min-w-0">
        <p className={eyebrow}>{t("memoryToday")}</p>
        <h2 id="memory-title" className="mt-1 font-display text-2xl font-semibold text-gold">{t("memoryAsk")}</h2>
        <p className="mt-2 text-muted-foreground">{t("memoryDueText", { n: due })}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {dueCards.length > 0 && (
            <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "h-11")}>{t("memoryCardsBtn", { n: dueCards.length })}</Link>
          )}
          {dueWrite.length > 0 && (
            <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "h-11")}>{t("memoryWriteBtn", { n: dueWrite.length })}</Link>
          )}
        </div>
        {hardLink && <div className="mt-1">{hardLink}</div>}
      </div>
      {mascot("encouraging")}
    </section>
  );
}
