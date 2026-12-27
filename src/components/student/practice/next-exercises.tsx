"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { parseWordIds, type ExerciseId } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";
import { useClassFlow } from "./class-flow";

// Otro ejercicio con las mismas palabras: primero se reconoce, luego se oye, luego se escribe.
// `min`: palabras que necesita para armarse (Emparejar y Elegir buscan opciones entre ellas).
const NEXT: { id: ExerciseId; key: "exerciseCard" | "exerciseWrite" | "exerciseListen" | "exerciseTones" | "exercisePair" | "exerciseFill" | "exercisePinyin" | "exerciseChoose" | "exerciseSentences" | "exerciseType"; min: number }[] = [
  { id: "tarjeta", key: "exerciseCard", min: 1 },
  { id: "escribir", key: "exerciseWrite", min: 1 },
  { id: "escuchar", key: "exerciseListen", min: 4 },
  { id: "tonos", key: "exerciseTones", min: 1 },
  { id: "emparejar", key: "exercisePair", min: 4 },
  { id: "completar", key: "exerciseFill", min: 4 },
  { id: "pinyin", key: "exercisePinyin", min: 1 },
  { id: "elegir", key: "exerciseChoose", min: 4 },
  { id: "frases", key: "exerciseSentences", min: 1 },
  { id: "teclear", key: "exerciseType", min: 1 },
];

/**
 * «Sigue con estas palabras»: al terminar una práctica, otro ejercicio con las mismas palabras
 * (sin repetir el que se acaba de hacer, que se lee de ?ejercicio=, ni los de `exclude`, que la
 * pantalla ya ofrece con su propio botón). «Habla» va desactivado con
 * «Muy pronto»: el ejercicio de pronunciar aún no existe. Sin palabras reales, no se muestra.
 */
export function NextExercises({ words, current, exclude = [], className }: { words: readonly string[]; current?: string; exclude?: readonly ExerciseId[]; className?: string }) {
  const t = useTranslations("StudentWorkspace");
  const params = useSearchParams();
  const ids = parseWordIds(words.join(","));
  // La clase ya decidió qué sigue.
  if (useClassFlow() || !ids.length) return null;
  const done = current ?? params.get("ejercicio") ?? "";
  const options = NEXT.filter((o) => o.id !== done && !exclude.includes(o.id) && ids.length >= o.min);
  const chip = "inline-flex min-h-11 items-center justify-center rounded-full border border-border px-4 text-sm font-medium";
  return (
    <section aria-labelledby="next-exercises" className={cn("w-full space-y-3", className)}>
      <h2 id="next-exercises" className="text-sm font-semibold text-muted-foreground">
        {ids.length === 1 ? t("nextOneTitle") : t("nextTitle", { n: ids.length })}
      </h2>
      <ul className="flex flex-wrap justify-center gap-2">
        {options.map((o) => (
          <li key={o.id}>
            <Link href={`/estudiante?repaso=estas&palabras=${ids.join(",")}&ejercicio=${o.id}`} className={cn(chip, "bg-card transition-colors hover:border-primary hover:text-primary")}>
              {t(o.key)}
            </Link>
          </li>
        ))}
        <li>
          <span aria-disabled className={cn(chip, "gap-2 border-dashed text-muted-foreground")}>
            {t("nextSpeak")}
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{t("nextSoon")}</span>
          </span>
        </li>
      </ul>
    </section>
  );
}
