"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { clearKnown } from "@/actions/student";
import { noteHomeChange } from "@/lib/home-freshness";
import { Button } from "@/components/ui/button";

// Devuelve al repaso una palabra que el alumno marcó «Ya la sé» o quitó. Vive en
// la ficha de la palabra (la que abre el rastreador): es el sitio donde mirar
// lo que ya no se pregunta y recuperarlo cuando quiera.
export function ReturnToReview({ senseId, kind }: { senseId: string; kind: "known" | "dismissed" }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm">
      <p className="text-muted-foreground">{done ? t("returnToReviewDone") : kind === "known" ? t("knownNote") : t("dismissedNote")}</p>
      {!done && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              if (await noteHomeChange(clearKnown(senseId))) {
                setDone(true);
                router.refresh();
              }
            })
          }
        >
          <RotateCcw aria-hidden /> {t("returnToReview")}
        </Button>
      )}
    </div>
  );
}
