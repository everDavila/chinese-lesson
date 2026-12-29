"use client";

import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { prefsStore } from "./student-store";

// Control general del pinyin de las frases: por defecto oculto, para leer el
// chino primero. Cada frase tiene además su propio botón para revelarlo.
// `compact` es la versión corta para ir junto al título «Frases en contexto».
export function SentencePinyinToggle({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("StudyCard");
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.snapshot, prefsStore.serverSnapshot);
  const toggle = () => prefsStore.set({ ...prefs, sentencePinyin: !prefs.sentencePinyin });
  if (compact) {
    return (
      <Button variant="ghost" className="-mr-2 h-11 px-3 font-normal text-primary" aria-pressed={prefs.sentencePinyin} aria-label={prefs.sentencePinyin ? t("sentencePinyinHide") : t("sentencePinyinShow")} onClick={toggle}>
        {prefs.sentencePinyin ? t("hideAllPinyin") : t("allPinyin")}
      </Button>
    );
  }
  return (
    <div className="mb-2 flex justify-end">
      <Button variant="outline" size="sm" aria-pressed={prefs.sentencePinyin} onClick={toggle}>
        {prefs.sentencePinyin ? <EyeOff /> : <Eye />} {prefs.sentencePinyin ? t("sentencePinyinHide") : t("sentencePinyinShow")}
      </Button>
    </div>
  );
}
