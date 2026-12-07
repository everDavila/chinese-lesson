import { Xiaomo, type XiaomoExpression } from "@/components/mascot";

// Estado vacío con Xiaomo, en lugar de un párrafo con borde punteado: dice qué
// falta y que no es un error. La pose acompaña el tono del mensaje.
export function EmptyState({ pose, children }: { pose: XiaomoExpression; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-6 text-center">
      <Xiaomo expression={pose} size={96} />
      <p className="max-w-sm text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
