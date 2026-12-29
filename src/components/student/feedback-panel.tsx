import { ArrowLeft, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReportTarget } from "@/lib/content-report";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./practice/answer-tone";
import { ReportButton } from "./practice/report-button";

// Panel de resultado de los ejercicios: sustituye a la barra de acciones cuando
// ya se corrigió. Va abajo, al alcance del pulgar, con el color del resultado
// (verde acierto, rojo fallo, ámbar ni lo uno ni lo otro, neutro cuando solo se resume) y un único botón para
// seguir. El color no es lo único que informa: lleva icono y título. Las prácticas
// con tarjeta y opciones (Elegir, Ordenar) muestran la respuesta en su contenido y
// aquí solo dicen el resultado; las demás todavía pasan el detalle como children.
// Con `report`, la bandera de «Reportar» a la derecha del título, también al acertar.
const STYLE = {
  right: { panel: ANSWER_TONE.right.surface, icon: ANSWER_TONE.right.solid },
  wrong: { panel: ANSWER_TONE.wrong.surface, icon: ANSWER_TONE.wrong.solid },
  /** Ámbar: ni acierto ni fallo (Gramática: «Bien dicho, pero…», «Puede estar bien»). */
  partial: { panel: ANSWER_TONE.partial.surface, icon: ANSWER_TONE.partial.solid },
  neutral: { panel: "border-border bg-card", icon: "bg-muted text-foreground" },
} as const;

export function FeedbackPanel({
  result,
  title,
  actionLabel,
  onAction,
  onBack,
  backLabel,
  note,
  report,
  secondary,
  compact = false,
  children,
}: {
  result: keyof typeof STYLE;
  title: React.ReactNode;
  actionLabel: string;
  onAction: () => void;
  /** Volver a la pregunta anterior, si la hay (con su nombre accesible). */
  onBack?: () => void;
  backLabel?: string;
  /** Línea corta bajo el título, p. ej. «Esta vuelve al final.». */
  note?: React.ReactNode;
  /** La pregunta en pantalla, para «Reportar» (y si hay sesión para enviarlo). */
  report?: { target: ReportTarget; signedIn: boolean };
  /** Botón junto al principal que abre o cierra algo de la pantalla, p. ej. «Descompón». */
  secondary?: { label: string; expanded: boolean; onClick: () => void };
  /** Una sola fila de alto fijo (hoja de cuaderno): mensaje, «Reportar» y seguir. El ✓ o ✗ ya está en la respuesta. */
  compact?: boolean;
  children?: React.ReactNode;
}) {
  const s = STYLE[result];
  if (compact) {
    return (
      <div className={cn("sticky bottom-0 z-10 border-t backdrop-blur", s.panel)} role="status" aria-live="polite">
        <div className="mx-auto flex h-20 w-full items-center gap-1 px-4 pl-5 sm:max-w-[600px] sm:px-0 lg:max-w-[min(900px,calc(100%-96px))]">
          {onBack && <Button variant="ghost" className="-ml-3 size-12 shrink-0 text-muted-foreground" aria-label={backLabel} onClick={onBack}><ArrowLeft className="size-5" /></Button>}
          <p className={cn("min-w-0 flex-1 font-display text-foreground", result === "wrong" || result === "partial" ? "text-[15px] leading-[1.25] font-medium lg:text-xl" : "text-xl font-semibold")}>
            {result === "wrong" && <span className="sr-only">Incorrecto. </span>}
            {title}
          </p>
          {report && <ReportButton target={report.target} signedIn={report.signedIn} className="size-12" />}
          <Button className="h-13 shrink-0 px-5 text-base font-semibold lg:min-w-50" onClick={onAction}>{actionLabel}</Button>
        </div>
      </div>
    );
  }
  return (
    <div className={cn("sticky bottom-0 z-10 border-t-4 backdrop-blur", s.panel)} role="status" aria-live="polite">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", s.icon)} aria-hidden>
            {result === "wrong" ? <X className="size-6" /> : <Check className="size-6" />}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-lg font-semibold">{title}</p>
            {note && <p className="text-sm text-muted-foreground">{note}</p>}
          </div>
          {report && <ReportButton target={report.target} signedIn={report.signedIn} className="-mr-2" />}
        </div>
        {children && <div className="max-h-[40svh] min-w-0 overflow-y-auto wrap-break-word">{children}</div>}
        <div className="flex gap-2">
          {onBack && (
            <Button variant="outline" size="icon-lg" aria-label={backLabel} onClick={onBack}>
              <ArrowLeft />
            </Button>
          )}
          {secondary && <Button variant="outline" size="lg" className="flex-1" aria-expanded={secondary.expanded} onClick={secondary.onClick}>{secondary.label}</Button>}
          <Button size="lg" className="flex-1" onClick={onAction}>{actionLabel}</Button>
        </div>
      </div>
    </div>
  );
}
