import { Xiaomo } from "@/components/mascot";
import { EXPERIENCE_EVENTS } from "@/components/mascot/experience";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ExitButton } from "../exit-button";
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
  children,
}: {
  title: string;
  index: number;
  count: number;
  /** Botones propios del ejercicio (Pinyin, velocidad, audio…). */
  children?: React.ReactNode;
}) {
  return (
    <header className="flex items-center gap-2 px-4 py-3 sm:px-6">
      <ExitButton answered={index > 0} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 text-center text-sm leading-tight text-muted-foreground">{title}</p>
        <div className="h-1.5 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="Avance de la práctica" aria-valuemin={0} aria-valuemax={count} aria-valuenow={index + 1}>
          <div className="h-full bg-primary transition-[width]" style={{ width: `${((index + 1) / count) * 100}%` }} />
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
  children,
}: {
  prompt: string;
  retry: boolean;
  promptHidden?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4 sm:px-6">
      <h1 className={promptHidden ? "sr-only" : "text-lg font-medium"}>{prompt}</h1>
      {retry && !promptHidden && <RetryHint className="-mt-4" />}
      {children}
    </main>
  );
}

export function RetryHint({ className }: { className?: string }) {
  return <p className={cn("text-sm font-medium text-primary", className)}>Otra vez, la fallaste antes</p>;
}

/** Lista de respuestas elegibles, una debajo de otra. */
export function AnswerList({ children }: { children: React.ReactNode }) {
  return <ul className="flex flex-col gap-3">{children}</ul>;
}

/** Texto del botón del panel de resultado. */
export const nextLabel = (isLast: boolean) => (isLast ? "Terminar" : "Siguiente");

type Miss = { id: string; hanzi: string; pinyin: string };

export function PracticeFinished({
  total,
  misses,
  verb = "verlas",
  qualifier = "a la primera",
  cards = true,
}: {
  total: number;
  misses: readonly Miss[];
  /** «verlas» u «oírlas»: cómo conviene repasar lo fallado. */
  verb?: "verlas" | "oírlas";
  /** Qué cuenta como acierto en el resumen («N de M a la primera»). */
  qualifier?: string;
  /** Ofrecer «Repasar con tarjetas» (no en Tonos: no mueve el repaso). */
  cards?: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <XiaomoMoment event="practice.complete" size={128} />
      <h1 className="text-3xl font-semibold">¡Listo!</h1>
      <p className="text-muted-foreground">
        {total - misses.length} de {total} {qualifier}.
        {misses.length > 0 ? ` Estas conviene volver a ${verb}:` : ""}
      </p>
      {misses.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2">
          {misses.map((m) => (
            <li key={m.id} className="flex flex-col items-center">
              <span lang="zh-Hans" className="font-hanzi text-3xl">{m.hanzi}</span>
              <ToneText pinyin={m.pinyin} colored className="text-sm" />
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap justify-center gap-3">
        {cards && <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants())}>Repasar con tarjetas</Link>}
        <Link href="/estudiante" className={cn(buttonVariants({ variant: cards ? "outline" : "default" }))}>Elegir otra práctica</Link>
        <Link href="/" className={cn(buttonVariants({ variant: "ghost" }))}>Volver al inicio</Link>
      </div>
    </main>
  );
}

/** Cuando la fuente no da para armar preguntas (pocas palabras, o ninguna que sirva). */
export function PracticeEmpty({
  title = "Faltan palabras distintas",
  reason,
  xiaomo = false,
}: {
  title?: string;
  reason: string;
  xiaomo?: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      {xiaomo && <Xiaomo expression={EXPERIENCE_EVENTS["empty.student"].expression} size={96} />}
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{reason}</p>
      <Link href="/estudiante" className={cn(buttonVariants())}>Elegir otra práctica</Link>
    </main>
  );
}
