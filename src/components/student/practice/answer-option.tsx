import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./answer-tone";

// Una respuesta elegible de Practicar (Elegir, Escuchar, Completar…). El ejercicio
// pone solo el contenido; el botón decide forma, foco y color según el estado.
//   idle     → sin corregir, tocable
//   selected → elegida, aún sin corregir (cuando se corrige con «Comprobar»)
//   right    → la respuesta correcta, ya corregida (la elegida o la que era)
//   wrong    → la elegida, y no era
//   dim      → otra opción, ya corregida: se apaga para no distraer
export type AnswerState = "idle" | "selected" | "right" | "wrong" | "dim";

/** Estado de una opción a partir de lo que ya se sabe de la pregunta. */
export function answerState({ checked, isAnswer, chosen }: { checked: boolean; isAnswer: boolean; chosen: boolean }): AnswerState {
  if (!checked) return chosen ? "selected" : "idle";
  if (isAnswer) return "right";
  return chosen ? "wrong" : "dim";
}

const STATE: Record<AnswerState, string> = {
  idle: "border-border bg-card hover:bg-muted",
  selected: "border-primary bg-primary/10 text-primary",
  right: ANSWER_TONE.right.surface,
  wrong: ANSWER_TONE.wrong.surface,
  dim: "border-border bg-card opacity-50",
};

export function AnswerOption({
  state,
  pressed,
  onClick,
  lang,
  label,
  className,
  children,
}: {
  state: AnswerState;
  /** Si es la opción que eligió el alumno (para lectores de pantalla). */
  pressed: boolean;
  onClick: () => void;
  lang?: string;
  /** Nombre accesible, cuando el contenido es solo un dibujo. */
  label?: string;
  /** Solo medidas y tipografía; el borde y el fondo no se sobrescriben. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state !== "idle" && state !== "selected"}
      aria-pressed={pressed}
      aria-label={label}
      lang={lang}
      className={cn(
        "relative flex h-full min-h-16 w-full flex-col items-center justify-center rounded-xl border-2 px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        STATE[state],
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * Marca de una opción ya corregida: ✓ en la correcta, ✗ en la tuya si fallaste, y el
 * mismo dato en texto para lectores de pantalla (el color nunca informa solo). Va dentro
 * de `AnswerOption`, en la esquina de arriba a la derecha (las opciones van en dos columnas); deja sitio con `px-7`.
 */
export function AnswerMark({ state }: { state: AnswerState }) {
  if (state !== "right" && state !== "wrong") return null;
  const right = state === "right";
  return (
    <>
      <span className={cn("absolute top-2 right-2", ANSWER_TONE[state].text)} aria-hidden>
        {right ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
      </span>
      <span className="sr-only">{right ? "(la correcta)" : "(tu respuesta, incorrecta)"}</span>
    </>
  );
}

/** Línea pequeña bajo una opción corregida: lo que de verdad es («es "amigo"»). */
export function AnswerNote({ lang, children }: { lang?: string; children: React.ReactNode }) {
  return <span lang={lang} className="mt-0.5 text-sm text-muted-foreground">{children}</span>;
}
