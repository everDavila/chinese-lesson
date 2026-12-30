import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Xiaomo } from "@/components/mascot";
import { Link } from "@/i18n/navigation";
import type { DueWord } from "@/lib/student-stats";
import { cn } from "@/lib/utils";

const go = (variant: "default" | "outline") => cn(buttonVariants({ size: "lg", variant }), "pra-go");

// El encabezado de «Practicar» (D52): cuántas palabras tocan hoy y un solo botón rojo para repasarlas,
// con Xiaomo apoyado en el borde de la hoja. Sin nada vencido, lo dice y deja el protagonismo a la hoja.
export async function PracticeMemory({ dueCards, dueWrite, mistakes = 0 }: { dueCards: DueWord[]; dueWrite: DueWord[]; /** Preguntas de «Mis errores»; 0 lo oculta. */ mistakes?: number }) {
  const t = await getTranslations("StudentWorkspace");
  // La misma palabra puede tocar en tarjetas y en escritura: se cuenta una vez.
  const due = new Set([...dueCards, ...dueWrite].map((d) => d.senseId)).size;
  const both = dueCards.length > 0 && dueWrite.length > 0;
  return (
    <PracticeHead title={due ? t("hubDue", { n: due }) : t("reviewUpToDate")} xiaomo={<Xiaomo expression={due ? "encouraging" : "happy"} size={176} animation="appear" className="pra-xm" />}>
      {(due > 0 || mistakes > 0) && (
        <div className="pra-do">
          {dueCards.length > 0 && <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={go("default")}>{both ? t("hubCardsN", { n: dueCards.length }) : t("hubReview", { n: due })}</Link>}
          {dueWrite.length > 0 && <Link href="/estudiante?repaso=1&ejercicio=escribir" className={go(both ? "outline" : "default")}>{both ? t("hubWriteN", { n: dueWrite.length }) : t("hubWrite", { n: due })}</Link>}
          {mistakes > 0 && <Link href="/estudiante?repaso=errores" className={go("outline")}>{t("mistakesCta", { n: mistakes })}</Link>}
        </div>
      )}
    </PracticeHead>
  );
}

/** Mientras llega el historial: el mismo sitio, para que la hoja no salte. */
export async function PracticeMemoryFallback() {
  return (
    <PracticeHead title={<span className="pra-wait" />} xiaomo={<span className="pra-xm" />}>
      <div className="pra-do" aria-busy><span className="pra-go pra-wait" /></div>
    </PracticeHead>
  );
}

async function PracticeHead({ title, xiaomo, children }: { title: React.ReactNode; xiaomo: React.ReactNode; children: React.ReactNode }) {
  const t = await getTranslations("StudentWorkspace");
  return (
    <div className="pra-top">
      <header className="pra-head">
        <h1><span className="pra-over">{t("pickTitle")}</span> <span className="pra-big">{title}</span></h1>
        {xiaomo}
      </header>
      {children}
    </div>
  );
}
