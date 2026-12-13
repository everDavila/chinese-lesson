import { cn } from "@/lib/utils";
import { ANSWER_TONE } from "./answer-tone";

// Una respuesta elegible de Practicar (Elegir, Escuchar, Completar…). El ejercicio
// pone solo el contenido; el botón decide forma, foco y color según el estado.
//   idle  → sin corregir, tocable
//   right → la respuesta correcta, ya corregida (la elegida o la que era)
//   wrong → la elegida, y no era
//   dim   → otra opción, ya corregida: se apaga para no distraer
export type AnswerState = "idle" | "right" | "wrong" | "dim";

/** Estado de una opción a partir de lo que ya se sabe de la pregunta. */
export function answerState({ checked, isAnswer, chosen }: { checked: boolean; isAnswer: boolean; chosen: boolean }): AnswerState {
  if (!checked) return "idle";
  if (isAnswer) return "right";
  return chosen ? "wrong" : "dim";
}

const STATE: Record<AnswerState, string> = {
  idle: "border-border bg-card hover:bg-muted",
  right: ANSWER_TONE.right.surface,
  wrong: ANSWER_TONE.wrong.surface,
  dim: "border-border bg-card opacity-50",
};

export function AnswerOption({
  state,
  pressed,
  onClick,
  lang,
  className,
  children,
}: {
  state: AnswerState;
  /** Si es la opción que eligió el alumno (para lectores de pantalla). */
  pressed: boolean;
  onClick: () => void;
  lang?: string;
  /** Solo medidas (alto mínimo, tipografía); el color no se sobrescribe. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state !== "idle"}
      aria-pressed={pressed}
      lang={lang}
      className={cn(
        "flex min-h-16 w-full flex-col items-center justify-center rounded-xl border-2 px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        STATE[state],
        className,
      )}
    >
      {children}
    </button>
  );
}
