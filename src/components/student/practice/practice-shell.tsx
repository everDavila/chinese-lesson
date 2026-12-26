import { Xiaomo } from "@/components/mascot";
import { EXPERIENCE_EVENTS } from "@/components/mascot/experience";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";
import { Suspense } from "react";
import { ExitButton } from "../exit-button";
import { MorePracticeLink } from "./more-practice-link";
import { ToneText } from "../tone-text";

// Carcasa común de los ejercicios de Practicar: cabecera con avance, cuerpo con
// el enunciado y el aviso de reintento, pantalla final y pantalla de «faltan
// palabras». El ejercicio solo pone su pregunta, sus respuestas y el detalle del
// panel de resultado. Texto en español mientras Practicar sea piloto.

/** Contenedor de pantalla: cabecera, cuerpo con scroll y panel de resultado abajo. */
export function PracticeFrame({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}

export function PracticeHeader({
  title,
  index,
  count,
  progress,
  headerRef,
  label,
  children,
}: {
  title: string;
  /** Posición actual (pregunta o ronda) y cuántas hay: el contador «3 / 10». */
  index: number;
  count: number;
  /** Lo que mide la barra, si no es la posición (Parejas: palabras emparejadas). */
  progress?: { value: number; max: number; label: string };
  /** Para llevar el foco a la cabecera al cambiar de ronda. */
  headerRef?: React.Ref<HTMLElement>;
  label?: string;
  /** Botones propios del ejercicio (Pinyin, velocidad, audio…). */
  children?: React.ReactNode;
}) {
  const bar = progress ?? { value: index + 1, max: count, label: "Avance de la práctica" };
  return (
    <header
      ref={headerRef}
      tabIndex={headerRef ? -1 : undefined}
      aria-label={label}
      className="flex scroll-mt-16 items-center gap-2 px-4 py-3 sm:px-6"
    >
      <ExitButton answered={index > 0} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{title}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label={bar.label} aria-valuemin={0} aria-valuemax={bar.max} aria-valuenow={bar.value}>
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(bar.value / bar.max) * 100}%` }} />
        </div>
      </div>
      <span className="text-sm tabular-nums text-muted-foreground">{index + 1} / {count}</span>
      {children}
    </header>
  );
}

/**
 * Cuerpo: enunciado y, si la pregunta ya se falló antes y aún no se corrige, el aviso.
 * Con `promptHidden` el enunciado queda solo para lectores de pantalla y el aviso de
 * reintento lo pone el ejercicio con <RetryHint> donde le encaje (Tonos, centrado).
 */
export function PracticeBody({
  prompt,
  retry,
  promptHidden = false,
  className,
  children,
}: {
  prompt: string;
  retry: boolean;
  promptHidden?: boolean;
  /** Solo el espaciado entre bloques, si el ejercicio lo necesita más junto. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main className={cn("mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6", className)}>
      <h1 className={promptHidden ? "sr-only" : "text-lg font-medium"}>{prompt}</h1>
      {retry && !promptHidden && <RetryHint className="-mt-4" />}
      {children}
    </main>
  );
}

export function RetryHint({ className }: { className?: string }) {
  return <p className={cn("text-sm font-medium text-primary", className)}>Otra vez, la fallaste antes</p>;
}

/**
 * Barra de acciones fija abajo, al alcance del pulgar, mientras no hay panel de
 * resultado (Comprobar, Pista, Siguiente). `className` cambia solo la disposición
 * interna (por defecto, una fila).
 */
export function PracticeActionBar({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t border-border bg-background/95 backdrop-blur">
      <div className={cn("mx-auto flex max-w-3xl items-center gap-2 px-4 py-3 sm:px-6", className)}>{children}</div>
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

/** Resumen habitual del final: «N de M a la primera. Estas conviene volver a verlas:». */
export function firstTrySummary({
  total,
  missed,
  verb = "verlas",
  qualifier = "a la primera",
}: {
  total: number;
  missed: number;
  /** «verlas» u «oírlas»: cómo conviene repasar lo fallado. */
  verb?: "verlas" | "oírlas";
  /** Qué cuenta como acierto («con todos los tonos bien a la primera»). */
  qualifier?: string;
}) {
  return `${total - missed} de ${total} ${qualifier}.${missed > 0 ? ` Estas conviene volver a ${verb}:` : ""}`;
}

export const REVIEW_CARDS = { href: "/estudiante?repaso=1&ejercicio=tarjeta", label: "Repasar con tarjetas" } as const;

/**
 * Pantalla final: «¡Listo!», el resumen, lo fallado (children) y las salidas.
 * `xiaomo` muestra `practice.complete` encima: solo en las pantallas del piloto de
 * Xiaomo (AGENTS.md, «Piloto v0.9»: Escuchar, Parejas y Tonos entre las prácticas);
 * sumarlo a otra es decisión de Ever, no de la carcasa.
 * `primary` es la salida destacada. Por defecto, «N palabras más» (o «Seguir repasando»):
 * el mismo ejercicio otra vez, que trae las siguientes (MorePracticeLink); fuera de
 * /estudiante, repasar con tarjetas. null la quita y destaca «Elegir otra práctica»
 * (Tonos: no mueve el repaso, así que repetir traería las mismas).
 * `words` (ids de lo practicado) añade «Repasar estas N con tarjetas»: acertar entre opciones
 * no domina una palabra, recordarla en la tarjeta sí.
 */
export function PracticeFinished({
  summary,
  primary,
  words = [],
  xiaomo = false,
  children,
}: {
  summary: string;
  xiaomo?: boolean;
  words?: readonly string[];
  primary?: { href: string; label: string } | null;
  children?: React.ReactNode;
}) {
  const cardsHref = cardsForWordsHref(words);
  const count = new Set(words).size;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      {xiaomo && <XiaomoMoment event="practice.complete" size={128} />}
      <h1 className="text-3xl font-semibold">¡Listo!</h1>
      <p className="text-muted-foreground">{summary}</p>
      {children}
      <div className="flex flex-wrap justify-center gap-3">
        {primary === undefined ? (
          <Suspense fallback={null}><MorePracticeLink fallback={REVIEW_CARDS} /></Suspense>
        ) : (
          primary && <Link href={primary.href} className={cn(buttonVariants())}>{primary.label}</Link>
        )}
        {cardsHref && <Link href={cardsHref} className={cn(buttonVariants({ variant: "outline" }))}>{count === 1 ? "Repasarla con tarjeta" : `Repasar estas ${count} con tarjetas`}</Link>}
        <Link href="/estudiante" className={cn(buttonVariants({ variant: primary === null ? "default" : cardsHref ? "ghost" : "outline" }))}>Elegir otra práctica</Link>
        <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
      </div>
      {cardsHref && <p className="text-sm text-balance text-muted-foreground">Las palabras se dominan con tarjetas: ahí las recuerdas sin ver las opciones.</p>}
    </main>
  );
}

/** Palabras falladas a la primera, con su pinyin coloreado; nada si no hubo. */
export function MissedWords({ misses }: { misses: readonly { id: string; hanzi: string; pinyin: string }[] }) {
  if (misses.length === 0) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {misses.map((m) => (
        <li key={m.id} className="flex flex-col items-center">
          <span lang="zh-Hans" className="font-hanzi text-3xl">{m.hanzi}</span>
          <ToneText pinyin={m.pinyin} colored className="text-sm" />
        </li>
      ))}
    </ul>
  );
}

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
      <Link href="/estudiante" className={cn(buttonVariants())}>{backLabel}</Link>
    </main>
  );
}
