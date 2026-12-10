import { Check, RotateCcw } from "lucide-react";
import type { Rating } from "./student-store";
import { cn } from "@/lib/utils";

const GLYPH = { 1: "↶", 2: "~", 3: "✓", 4: "✓✓" } as const;
const GLYPH_TONE = { 1: "text-rating-1", 2: "text-rating-2", 3: "text-rating-3", 4: "text-rating-4" } as const;

// Glifo de color de cada valoración (↶ ~ ✓ ✓✓), sin círculo: se distinguen por forma
// y por color. Es el de la barra y el resumen del repaso; el círculo (RatingDot) sigue
// en las otras pantallas.
export function RatingGlyph({ value, className }: { value: Rating; className?: string }) {
  return (
    <span className={cn("text-2xl leading-none font-bold", GLYPH_TONE[value], className)} aria-hidden>
      {GLYPH[value]}
    </span>
  );
}

// Círculo de color de cada valoración. «No la sé» lleva una flecha de
// repetir y «Fácil» un check: así no depende solo del color.
export function RatingDot({ value, tone }: { value: Rating; tone: string }) {
  const Icon = value === 4 ? Check : value === 1 ? RotateCcw : null;
  return (
    <span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-black", tone)} aria-hidden>
      {Icon && <Icon className="size-3" strokeWidth={3} />}
    </span>
  );
}
