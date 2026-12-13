import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

// Sello de una insignia: rojo sello (lo que sí se entendió del prototipo). Ganada: lleno.
// A medias: se llena desde abajo según el avance. Sin empezar: silueta de trazo discontinuo,
// el hueco visible que invita a completarla. Decorativo: el texto de al lado lo dice todo.
export function Seal({ progress, earned, children, className }: { progress: number; earned: boolean; children: ReactNode; className?: string }) {
  const pct = earned ? 100 : Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const style = { "--fill": `${pct}%` } as CSSProperties;
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        "relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border-2 font-hanzi text-3xl",
        earned && "border-seal text-white",
        !earned && pct > 0 && "border-seal text-foreground",
        pct === 0 && "border-dashed border-gold/50 text-muted-foreground/40",
        className,
      )}
    >
      {pct > 0 && (
        <span className={cn("absolute inset-x-0 bottom-0 bg-seal", earned ? "opacity-100" : "opacity-45")} style={{ height: "var(--fill)" }} />
      )}
      <span className="relative grid place-items-center" lang="zh-Hans">{children}</span>
    </span>
  );
}
