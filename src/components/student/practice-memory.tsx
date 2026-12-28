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
export async function PracticeMemory({ stats, dueCards, dueWrite, mistakes = 0 }: { stats: StudentStats; dueCards: DueWord[]; dueWrite: DueWord[]; /** Preguntas de «Mis errores»; 0 lo oculta. */ mistakes?: number }) {
  const t = await getTranslations("StudentWorkspace");
  const due = dueCards.length + dueWrite.length;
  const hardLink = stats.hard.length > 0 && (
    <Link href="/estudiante?repaso=dificiles" className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">{t("weakCta")}</Link>
  );
  const mistakesLink = mistakes > 0 && (
    <Link href="/estudiante?repaso=errores" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12 sm:h-11")}>{t("mistakesCta", { n: mistakes })}</Link>
  );
  const eyebrow = "text-sm tracking-widest text-muted-foreground uppercase";
  // Móvil (360 px): Xiaomo pequeño junto al texto (arriba a la derecha) y los botones a todo el ancho
  // debajo, para empezar a repasar sin hacer scroll. Desde `sm`, Xiaomo grande a la derecha.
  const shell = "grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-3 overflow-hidden rounded-2xl border border-gold/30 bg-[color-mix(in_srgb,var(--gold)_8%,var(--card))] p-4 sm:gap-x-2 sm:px-6 sm:py-5";
  const mascot = (pose: "encouraging" | "happy") => <Xiaomo expression={pose} size={208} animation="appear" className="col-start-2 row-start-1 size-20! shrink-0 sm:row-span-2 sm:-my-4 sm:size-44! lg:size-52!" />;
  const actions = "col-span-2 flex flex-col gap-2 sm:col-span-1 sm:flex-row sm:flex-wrap";

  if (due === 0) {
    return (
      <section aria-labelledby="memory-title" className={shell}>
        <div className="col-start-1 row-start-1 min-w-0">
          <p className={eyebrow}>{t("memoryToday")}</p>
          <h2 id="memory-title" className="mt-1 font-display text-2xl font-semibold text-gold">{t("reviewUpToDate")}</h2>
          <p className="mt-1 text-muted-foreground">{t("reviewNone")}</p>
        </div>
        {mascot("happy")}
        {(mistakesLink || hardLink) && (
          <div className="col-span-2 flex flex-col gap-2 sm:col-span-1 sm:flex-row sm:flex-wrap sm:items-center">
            {mistakesLink}
            {hardLink}
          </div>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby="memory-title" className={shell}>
      <div className="col-start-1 row-start-1 min-w-0">
        <p className={eyebrow}>{t("memoryToday")}</p>
        <h2 id="memory-title" className="mt-1 font-display text-2xl font-semibold text-gold">{t("memoryAsk")}</h2>
        <p className="mt-1 text-muted-foreground">{t("memoryDueText", { n: due })}</p>
      </div>
      {mascot("encouraging")}
      <div className={actions}>
        <div className="contents">
          {dueCards.length > 0 && (
            <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "h-12 sm:h-11")}>{t("memoryCardsBtn", { n: dueCards.length })}</Link>
          )}
          {dueWrite.length > 0 && (
            <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "h-12 sm:h-11")}>{t("memoryWriteBtn", { n: dueWrite.length })}</Link>
          )}
          {mistakesLink}
        </div>
        {hardLink}
      </div>
    </section>
  );
}
