import type { LucideIcon } from "lucide-react";

// Estado vacío con un icono en un círculo tintado, en lugar de un párrafo con
// borde punteado: dice qué falta y que no es un error.
export function EmptyState({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden>
        <Icon className="size-6" />
      </span>
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
