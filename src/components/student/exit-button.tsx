"use client";

import { useEffect } from "react";
import { NAV_START } from "@/components/nav-progress";
import { buttonVariants } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useClassFlow } from "./practice/class-flow";

const PICKER = "/estudiante";
const EXIT_FLAG = "renshi:salio-de-ejercicio";

// Salir instantáneo. El selector se arma en el servidor (temas con progreso, franja de
// repaso): volver a él con push costaba ~850 ms. Con Cache Components, Next no precarga
// datos dinámicos sin caché (la precarga «full» vuelve vacía), pero sí guarda la página
// de cada entrada del historial: volver ATRÁS al selector se pinta en ~15 ms, sin pedir
// nada. Así que, si el ejercicio se abrió desde el selector en esta misma visita, «Salir»
// es router.back(); si se llegó por enlace o recarga, push como siempre. Esa copia es de
// antes de practicar: ya pintado, el selector pide los números frescos (FreshAfterExit).
// Estado de módulo: sobrevive a las navegaciones en cliente y muere con una recarga, que
// es justo cuando ya no hay copia del selector en el historial.
let leftPickerAt = Number.NEGATIVE_INFINITY;
let enteredFromPicker: string | null = null;

/** En el selector: marca cuándo se sale de él y, si se volvió con «Salir», pide los datos frescos. */
export function FreshAfterExit() {
  const router = useRouter();
  useEffect(() => {
    let id: ReturnType<typeof setTimeout> | undefined;
    if (sessionStorage.getItem(EXIT_FLAG) === "1") {
      sessionStorage.removeItem(EXIT_FLAG);
      // Fuera de la transición de la navegación: si no, React esperaría al servidor para pintar.
      id = setTimeout(() => router.refresh(), 0);
    }
    return () => {
      clearTimeout(id);
      leftPickerAt = performance.now();
    };
  }, [router]);
  return null;
}

// «Salir» de un ejercicio. Cada respuesta se guarda en el momento en que se da, así que salir
// a la mitad no pierde nada de lo respondido: solo se deja la sesión (en qué pregunta ibas y el
// resumen final). Si ya respondió algo, se avisa antes de salir para evitar un toque accidental;
// si no ha respondido nada, sale directo.
export function ExitButton({ answered, className: extra, ariaLabel, children = "Salir" }: { answered: boolean; className?: string; ariaLabel?: string; children?: React.ReactNode }) {
  const router = useRouter();
  const flow = useClassFlow();
  const [confirm, dialog] = useConfirm();
  const className = cn(buttonVariants({ variant: "ghost" }), extra);

  useEffect(() => {
    // El ejercicio tarda en llegar del servidor tras dejar el selector (más en 4G): 15 s de margen.
    // Si en ese rato pasó por otra pantalla, back vuelve a esa, que es de donde vino: también vale.
    if (performance.now() - leftPickerAt < 15_000) {
      enteredFromPicker = location.href;
      leftPickerAt = Number.NEGATIVE_INFINITY;
    }
  }, []);

  const leave = () => {
    if (flow) return flow.leave();
    window.dispatchEvent(new Event(NAV_START));
    if (enteredFromPicker === location.href) {
      enteredFromPicker = null;
      sessionStorage.setItem(EXIT_FLAG, "1");
      router.back();
    } else {
      router.push(PICKER);
    }
  };

  if (!answered) {
    return (
      <Link
        href={flow ? "/lab/clase" : PICKER}
        aria-label={ariaLabel}
        className={className}
        onClick={(e) => {
          // Con Ctrl/⌘ o rueda, que el navegador abra otra pestaña como siempre.
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          leave();
        }}
      >
        {children}
      </Link>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        className={className}
        onClick={async () => {
          const ok = await confirm({
            title: flow ? "¿Salir de la clase?" : "¿Salir de la partida?",
            description: flow ? "Lo que ya respondiste queda guardado. Hoy puedes volver y seguir en este mismo bloque." : "Lo que ya respondiste queda guardado. Dejarás esta sesión a medias y no verás el resumen final.",
            confirmLabel: "Salir",
            cancelLabel: "Seguir aquí",
          });
          if (ok) leave();
        }}
      >
        {children}
      </button>
      {dialog}
    </>
  );
}
