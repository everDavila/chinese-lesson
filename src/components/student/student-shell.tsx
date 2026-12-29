import { getDueCount } from "@/lib/student-stats";
import { getAccountId } from "@/lib/account";
import { StudentShellClient } from "./student-shell-client";

// Marco del espacio del alumno. Cuenta las palabras vencidas para el punto de
// aviso de «Practicar», pero sin esperarlas: lanza la consulta y entrega la
// promesa al cliente, así el contenido no queda detrás de un viaje de red extra.
export function StudentShell({ name, children }: { name: string; children: React.ReactNode }) {
  return <StudentShellClient name={name} dueCountPromise={getDueCount()} accountPromise={getAccountId()}>{children}</StudentShellClient>;
}
