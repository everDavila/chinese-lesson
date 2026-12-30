"use client";

import { createContext, useContext, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

// Cuando un ejercicio va dentro de «Clase de hoy», al terminar avisa en vez de mostrar su resultado, y
// «Salir» vuelve a la clase. Los ejercicios no saben en qué bloque están: lo dice este contexto, que
// fuera de la clase es null y no cambia nada.

export type ClassFlow = {
  /** La clase a la que pertenecen las respuestas. */
  classId: string;
  /** Dirección de la clase, para abrir «Salir» en otra pestaña. */
  href: string;
  /** El bloque terminó: pasa al siguiente. */
  finish: () => void;
  /** Quedan tarjetas, pero se acabó el tiempo de «Repasar»: toca terminar el bloque. Se pregunta al pasar de tarjeta. */
  timeUp: () => boolean;
  /** Volver a la portada de la clase, sin perder el sitio. */
  leave: () => void;
};

const Context = createContext<ClassFlow | null>(null);
export const ClassFlowProvider = Context.Provider;
export const useClassFlow = () => useContext(Context);

/** Ocupa el lugar del resultado: avisa una sola vez y espera a que la clase cambie de pantalla. */
export function ContinueClass() {
  const flow = useClassFlow();
  const told = useRef(false);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    flow?.finish();
  }, [flow]);
  return <main className="flex-1" aria-busy />;
}

/** En la clase, un ejercicio que no se puede armar no la deja atascada. */
export function ClassAware({ children }: { children: React.ReactNode }) {
  const flow = useClassFlow();
  return flow ? <Button size="lg" onClick={flow.finish}>Seguir con la clase</Button> : children;
}
