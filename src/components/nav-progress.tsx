"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Barra de carga arriba mientras el servidor arma la página siguiente. Empieza al tocar
// un enlace interno (o al disparar «renshi:nav-start», que usa el selector de Practicar,
// que navega con router.push) y termina cuando cambia la URL.
export const NAV_START = "renshi:nav-start";

export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = pathname + (search ? `?${search}` : "");
  // La barra se enciende guardando en qué URL estaba el alumno; en cuanto la URL cambia, se apaga.
  const [from, setFrom] = useState<string | null>(null);
  const active = from === here;

  useEffect(() => {
    const start = () => setFrom(location.pathname + location.search);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest("a");
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick);
    window.addEventListener(NAV_START, start);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener(NAV_START, start);
    };
  }, []);

  if (!active) return null;
  return (
    <div role="progressbar" aria-label="Cargando" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-1 overflow-hidden bg-gold/20">
      <div className="h-full w-1/3 animate-[nav-slide_1.1s_ease-in-out_infinite] rounded-full bg-gold" />
    </div>
  );
}
