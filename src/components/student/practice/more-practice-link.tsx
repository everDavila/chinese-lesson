"use client";

import { useSearchParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { parseAmount } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";

/**
 * Salida principal de la pantalla final: el mismo ejercicio otra vez, con la misma
 * fuente y cantidad. El servidor arma cada práctica con lo vencido y luego lo nuevo
 * (planPractice), y lo recién hecho ya quedó guardado con su próxima fecha, así que
 * la misma URL trae las palabras siguientes. `otra` cambia en cada vuelta para que la
 * página se arme de nuevo (la práctica va con key por parámetros); el servidor lo ignora.
 * Fuera de una práctica de /estudiante (el banco de pruebas) muestra `fallback`.
 */
export function MorePracticeLink({ fallback, ...look }: { fallback: { href: string; label: string } } & Pick<NonNullable<Parameters<typeof buttonVariants>[0]>, "variant" | "size">) {
  const params = useSearchParams();
  const fromSource = !!params.get("fuente");
  if (!fromSource && !params.get("repaso")) {
    return <Link href={fallback.href} className={cn(buttonVariants(look))}>{fallback.label}</Link>;
  }
  const next = new URLSearchParams(params);
  next.set("otra", String((Number(params.get("otra")) || 0) + 1));
  const label = fromSource && params.get("nuevas") !== "no" ? `${parseAmount(params.get("n") ?? undefined)} palabras más` : "Seguir repasando";
  return <Link href={`/estudiante?${next}`} className={cn(buttonVariants(look))}>{label}</Link>;
}
