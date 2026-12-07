import { getDueCount } from "@/lib/student-stats";
import { StudentShellClient } from "./student-shell-client";

// Marco del espacio del alumno. Lee cuántas palabras tiene vencidas para el punto
// de aviso de «Practicar» y delega el dibujo en el componente de cliente.
export async function StudentShell({ name, children }: { name: string; children: React.ReactNode }) {
  const dueCount = await getDueCount();
  return <StudentShellClient name={name} dueCount={dueCount}>{children}</StudentShellClient>;
}
