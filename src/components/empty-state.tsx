import { Xiaomo } from "@/components/mascot";
import { EXPERIENCE_EVENTS } from "@/components/mascot/experience";

// Estado vacío con Xiaomo, en lugar de un párrafo con borde punteado: dice qué falta y que
// no es un error. Una sola implementación para alumno y docente; la pose sale del contrato
// de experiencia (empty.student → neutral, empty.teacher → explaining). Quieta, sin mensaje
// propio: el texto lo pone cada pantalla. Una sola mascota por estado vacío.
export function EmptyState({ role = "student", children, className }: { role?: "student" | "teacher"; children: React.ReactNode; className?: string }) {
  const { expression } = EXPERIENCE_EVENTS[`empty.${role}`];
  return (
    <div className={className ?? "flex flex-col items-center gap-3 rounded-xl border border-dashed border-border p-6 text-center"} data-empty-state={role}>
      <Xiaomo expression={expression} size={96} />
      <div className="max-w-sm text-sm text-muted-foreground">{children}</div>
    </div>
  );
}
