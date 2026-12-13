import { ArrowLeft, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./practice/answer-tone";

// Panel de resultado de los ejercicios: sustituye a la barra de acciones cuando
// ya se corrigió. Va abajo, al alcance del pulgar, con el color del resultado
// (verde acierto, rojo fallo, neutro cuando solo se resume), el detalle de la
// respuesta y un único botón para seguir. El color no es lo único que informa:
// lleva icono y título.
const STYLE = {
  right: { panel: ANSWER_TONE.right.surface, icon: ANSWER_TONE.right.solid },
  wrong: { panel: ANSWER_TONE.wrong.surface, icon: ANSWER_TONE.wrong.solid },
  neutral: { panel: "border-border bg-card", icon: "bg-muted text-foreground" },
} as const;

export function FeedbackPanel({
  result,
  title,
  actionLabel,
  onAction,
  onBack,
  backLabel,
  xiaomo = false,
  children,
}: {
  result: keyof typeof STYLE;
  title: string;
  actionLabel: string;
  onAction: () => void;
  /** Volver a la pregunta anterior, si la hay (con su nombre accesible). */
  onBack?: () => void;
  backLabel?: string;
  /**
   * Ejercicio con respuesta objetivamente verificable (Escuchar, Emparejar, Tonos): Xiaomo
   * acompaña el acierto (happy) o el error (encouraging). Nunca para autoevaluaciones.
   */
  xiaomo?: boolean;
  children?: React.ReactNode;
}) {
  const s = STYLE[result];
  return (
    <div className={cn("sticky bottom-0 z-10 border-t-4 backdrop-blur", s.panel)} role="status" aria-live="polite">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", s.icon)} aria-hidden>
            {result === "wrong" ? <X className="size-6" /> : <Check className="size-6" />}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-lg font-semibold">{title}</p>
          </div>
          {xiaomo && result !== "neutral" && (
            <XiaomoMoment event={result === "right" ? "practice.correct" : "practice.incorrect"} objectiveResult size={64} className="shrink-0" />
          )}
        </div>
        {children && <div className="max-h-[40svh] min-w-0 overflow-y-auto wrap-break-word">{children}</div>}
        <div className="flex gap-2">
          {onBack && (
            <Button variant="outline" size="icon-lg" aria-label={backLabel} onClick={onBack}>
              <ArrowLeft />
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={onAction}>{actionLabel}</Button>
        </div>
      </div>
    </div>
  );
}
