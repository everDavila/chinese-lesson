"use client";

import { NAV_START } from "@/components/nav-progress";
import { buttonVariants } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// «Salir» de un ejercicio. Cada respuesta se guarda en el momento en que se da, así que salir
// a la mitad no pierde nada de lo respondido: solo se deja la sesión (en qué pregunta ibas y el
// resumen final). Si ya respondió algo, se avisa antes de salir para evitar un toque accidental;
// si no ha respondido nada, sale directo.
export function ExitButton({ answered }: { answered: boolean }) {
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const className = cn(buttonVariants({ variant: "ghost" }));

  if (!answered) {
    return (
      <Link href="/estudiante" className={className}>
        Salir
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          const ok = await confirm({
            title: "¿Salir de la partida?",
            description: "Lo que ya respondiste queda guardado. Dejarás esta sesión a medias y no verás el resumen final.",
            confirmLabel: "Salir",
            cancelLabel: "Seguir aquí",
          });
          if (!ok) return;
          window.dispatchEvent(new Event(NAV_START));
          router.push("/estudiante");
        }}
      >
        Salir
      </button>
      {dialog}
    </>
  );
}
