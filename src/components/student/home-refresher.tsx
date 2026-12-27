"use client";

import { useEffect, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { flushOutbox } from "@/lib/outbox";
import { lastHomeChange, settleHomeWrites, subscribeHomeChange } from "@/lib/home-freshness";

// Último cambio ya atendido en esta pestaña: si el reloj del teléfono va adelantado respecto
// al del servidor, la foto nueva podría seguir pareciendo vieja y pediríamos otra sin fin.
let handled = 0;

/**
 * El inicio sale al instante desde la memoria del navegador (ver student-home-data). Si desde
 * esa foto hubo práctica, las cifras que pueden haber cambiado se marcan como «calculando»
 * (data-recalc; cada cifra decide cómo verse) hasta que llega la foto nueva: nunca un número
 * y luego otro. Los botones siguen funcionando mientras tanto.
 */
export function HomeRefresher({ takenAt, children }: { takenAt: number; children: ReactNode }) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  // En el servidor y al hidratar: 0 (la página recién pedida ya trae lo último).
  const changed = useSyncExternalStore(subscribeHomeChange, lastHomeChange, () => 0);
  const stale = changed > takenAt && changed > handled;

  useEffect(() => {
    if (!stale) return;
    let cancelled = false;
    void (async () => {
      // Primero que llegue al servidor lo que la práctica dejó guardado; si no, la foto
      // nueva saldría igual de vieja.
      await settleHomeWrites();
      await flushOutbox();
      if (cancelled) return;
      handled = Math.max(handled, changed);
      startTransition(() => router.refresh());
    })();
    return () => {
      cancelled = true;
    };
  }, [stale, changed, router]);

  const recalc = stale || refreshing;
  return (
    <div data-recalc={recalc} aria-busy={recalc || undefined} className="group/home contents">
      {children}
    </div>
  );
}
