import { Xiaomo } from "@/components/mascot";
import { EXPERIENCE_EVENTS } from "@/components/mascot/experience";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ExitButton } from "../exit-button";
import { ClassAware } from "./class-flow";

// Carcasa común de los ejercicios de Practicar: cabecera con avance, cuerpo con
// el enunciado y pantalla de «faltan palabras» (el final, en practice-results.tsx). El ejercicio solo pone su pregunta, sus respuestas y el detalle del
// panel de resultado. Texto en español mientras Practicar sea piloto.

/** Contenedor de pantalla: cabecera, cuerpo con scroll y panel de resultado abajo. */
export function PracticeFrame({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}

export type PracticeStep = "right" | "partial" | "wrong" | "current" | "todo";
const STEP: Record<PracticeStep, string> = { right: "bg-rating-3", partial: "bg-rating-2", wrong: "bg-rating-1", current: "bg-gold", todo: "bg-border" };

export function PracticeHeader({
  title,
  index,
  count,
  progress,
  steps,
  segments,
  headerRef,
  label,
  onExit,
  notebook = false,
  children,
}: {
  title: string;
  /** Posición actual (pregunta o ronda) y cuántas hay: el contador «3 / 10». */
  index: number;
  count: number;
  /** Lo que mide la barra, si no es la posición (Parejas: palabras emparejadas). */
  progress?: { value: number; max: number; label: string };
  /** Un tramo por pregunta en vez de la barra seguida, con cómo salió cada una. */
  steps?: readonly PracticeStep[];
  /** Un tramo por ronda y cuánto lleva cada una, de 0 a 1 (Parejas). El contador es el de `progress`. */
  segments?: readonly number[];
  /** Para llevar el foco a la cabecera al cambiar de ronda. */
  headerRef?: React.Ref<HTMLElement>;
  label?: string;
  /** Salida propia, si el ejercicio no se abrió desde Practicar. */
  onExit?: () => void;
  /** Sobre la hoja de cuaderno: mismo ancho que ella, barra ocre y botones de 48 px. */
  notebook?: boolean;
  /** Botones propios del ejercicio (Pinyin, velocidad, audio…). */
  children?: React.ReactNode;
}) {
  const bar = progress ?? { value: index + 1, max: count, label: "Avance de la práctica" };
  return (
    <header
      ref={headerRef}
      tabIndex={headerRef ? -1 : undefined}
      aria-label={label}
      className={cn("flex scroll-mt-16 items-center gap-2 px-4 py-3 sm:px-6", notebook && "mx-auto w-full py-1.5 sm:max-w-[600px] sm:px-0 lg:max-w-[min(900px,calc(100%-96px))] lg:py-3.5 [&_a]:min-h-12 [&_button]:min-h-12 [&_button]:px-3")}
    >
      {onExit ? <Button variant="ghost" onClick={onExit}>Salir</Button> : <ExitButton answered={index > 0} />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{title}</p>
        <div className={cn("h-1.5 overflow-hidden rounded-full", steps || segments ? "flex gap-1" : "bg-border")} role="progressbar" aria-label={bar.label} aria-valuemin={0} aria-valuemax={bar.max} aria-valuenow={bar.value}>
          {steps ? steps.map((s, i) => <span key={i} data-step={s} className={cn("h-full flex-1 rounded-full", STEP[s])} />) : segments ? segments.map((part, i) => <span key={i} className="flex-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-[var(--dim-voc)] transition-[width]" style={{ width: `${part * 100}%` }} /></span>) : <div className={cn("h-full transition-[width]", notebook ? "bg-[var(--dim-voc)]" : "bg-primary")} style={{ width: `${(bar.value / bar.max) * 100}%` }} />}
        </div>
      </div>
      <span className="text-sm tabular-nums text-muted-foreground">{segments ? bar.value : index + 1} / {count}</span>
      {children}
    </header>
  );
}

/** Cuerpo con el enunciado. Con `promptHidden` queda solo para lectores de pantalla (Tonos). */
export function PracticeBody({
  prompt,
  promptHidden = false,
  className,
  children,
}: {
  prompt: string;
  promptHidden?: boolean;
  /** Solo el espaciado entre bloques, si el ejercicio lo necesita más junto. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main className={cn("mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6", className)}>
      <h1 className={promptHidden ? "sr-only" : "text-lg font-medium"}>{prompt}</h1>
      {children}
    </main>
  );
}

/**
 * Barra de acciones fija abajo, al alcance del pulgar, mientras no hay panel de
 * resultado (Comprobar, Pista, Siguiente). `className` cambia solo la disposición
 * interna (por defecto, una fila). Con `notebook`, del mismo alto y ancho que el FeedbackPanel `compact`
 * que la reemplaza: la hoja no se mueve al corregir.
 */
export function PracticeActionBar({ className, notebook = false, children }: { className?: string; notebook?: boolean; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur">
      <div className={cn("mx-auto flex items-center gap-2 px-4", notebook ? "h-20 w-full px-5 sm:max-w-[600px] sm:px-0 lg:max-w-[min(900px,calc(100%-96px))]" : "max-w-3xl py-3 sm:px-6", className)}>{children}</div>
    </div>
  );
}

/** Lista de respuestas elegibles, una debajo de otra. */
/** Opciones en dos columnas (Ever, 2026-12-26: una debajo de otra ocupaban mucho); si son impares, la última va centrada. */
export function AnswerList({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 [&>li:last-child:nth-child(odd)]:col-span-2 [&>li:last-child:nth-child(odd)]:mx-auto [&>li:last-child:nth-child(odd)]:w-[calc(50%-0.375rem)]">{children}</ul>;
}

/** Texto del botón del panel de resultado. */
export const nextLabel = (isLast: boolean) => (isLast ? "Terminar" : "Siguiente");

export const REVIEW_CARDS = { href: "/estudiante?repaso=1&ejercicio=tarjeta", label: "Repasar con tarjetas" } as const;

/** Cuando la fuente no da para armar preguntas (pocas palabras, o ninguna que sirva). */
export function PracticeEmpty({
  title = "Faltan palabras distintas",
  reason,
  xiaomo = false,
  backLabel = "Elegir otra práctica",
}: {
  title?: string;
  reason?: string;
  xiaomo?: boolean;
  /** Texto del enlace de vuelta al selector (traducido, cuando la pantalla lo está). */
  backLabel?: string;
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      {xiaomo && <Xiaomo expression={EXPERIENCE_EVENTS["empty.student"].expression} size={96} />}
      <h1 className="text-2xl font-semibold">{title}</h1>
      {reason && <p className="text-muted-foreground">{reason}</p>}
      <ClassAware>
        <Link href="/estudiante" className={cn(buttonVariants())}>{backLabel}</Link>
      </ClassAware>
    </main>
  );
}
