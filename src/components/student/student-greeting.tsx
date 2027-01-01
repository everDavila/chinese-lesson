"use client";

import { useEffect, useState } from "react";
import { Xiaomo, type XiaomoExpression } from "@/components/mascot";

// Xiaomo en el inicio del alumno. Primera visita registrada en este dispositivo: saludo
// animado (greeting + greet). Después: la cara de cada momento, sin animación. La marca es de localStorage,
// por usuario; no hay tabla ni nada en Supabase. Si el almacenamiento no está disponible,
// no saluda (nunca repite el saludo «por si acaso»).
// Primero se pinta sin saludo (también en el servidor) y el saludo entra tras hidratar, así el
// saludo no parpadea ni se repite al renderizar de nuevo, cambiar de tema o de idioma.
export const greetingKey = (userId: string) => `renshi:alumno:saludo:v1:${userId}`;

export function StudentGreeting({ userId, expression = "neutral", className }: { userId: string; expression?: XiaomoExpression; className?: string }) {
  const [first, setFirst] = useState(false);
  useEffect(() => {
    try {
      const key = greetingKey(userId);
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, new Date().toISOString());
      setFirst(true); // eslint-disable-line react-hooks/set-state-in-effect -- la marca solo se puede leer en el cliente
    } catch {}
  }, [userId]);
  return first
    ? <Xiaomo expression="greeting" animation="greet" size={128} eager className={className} />
    : <Xiaomo expression={expression} size={128} eager className={className} />;
}
