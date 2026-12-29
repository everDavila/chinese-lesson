"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// «Volver» para pantallas interiores. Como la app instalada (standalone) no tiene
// barra del navegador, y en iPhone tampoco botón de atrás, cada pantalla lo lleva
// visible. Vuelve en el historial si lo hay (conserva filtros y posición) y, si se
// entró por un enlace directo o al abrir la app, va a la pantalla de reserva.
export function BackButton({ fallback, label, className }: { fallback: string; label: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className={cn(
        "-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-medium text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <ChevronLeft className="size-5" aria-hidden />
      {label}
    </button>
  );
}
