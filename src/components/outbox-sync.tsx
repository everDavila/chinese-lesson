"use client";

import { useEffect } from "react";
import { flushOutbox } from "@/lib/outbox";

// Vacía la cola de envíos pendientes al abrir la app, al volver la red y al
// volver a la pestaña. Va en el layout: así lo jugado sin conexión se sube
// aunque el alumno abra otra pantalla.
export function OutboxSync() {
  useEffect(() => {
    void flushOutbox();
    const onVisible = () => document.visibilityState === "visible" && void flushOutbox();
    const onOnline = () => void flushOutbox();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
