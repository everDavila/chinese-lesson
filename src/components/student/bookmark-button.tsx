"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { toggleBookmark } from "@/actions/student";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Corazón de favorita en la tarjeta. Optimista: cambia ya y se corrige si el servidor falla.
// Si la pantalla lo muestra en dos sitios (StudyCard), el padre pasa `value` y `onValueChange` para que no se desincronicen.
export function BookmarkButton({ senseId, initial, value, onValueChange }: { senseId: string; initial: boolean; value?: boolean; onValueChange?: (on: boolean) => void }) {
  const t = useTranslations("StudyCard");
  const [own, setOwn] = useState(initial);
  const on = value ?? own;
  const setOn = (next: boolean) => {
    setOwn(next);
    onValueChange?.(next);
  };
  const [, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      size="icon"
      aria-pressed={on}
      aria-label={on ? t("bookmarkOn") : t("bookmarkOff")}
      onClick={() => {
        const before = on;
        setOn(!before);
        startTransition(async () => {
          const result = await toggleBookmark(senseId);
          setOn(result ?? before);
        });
      }}
    >
      <Heart className={cn(on && "fill-primary text-primary")} />
    </Button>
  );
}
