"use client";

import { useTranslations } from "next-intl";
import { setCollectionIconAction, type Result } from "@/actions/manage";
import { ThemeIcon } from "@/components/student/theme-icon";
import { themeGroup } from "@/lib/practice-pick";
import { resolveThemeIcon, THEME_ICON_LABELS, THEME_ICON_NAMES, type ThemeIconName } from "@/lib/theme-icons";
import { inputCls } from "./shell";
import { cn } from "@/lib/utils";

// Selector del icono de un tema para el alumno (solo admin). «Automático» deja que
// la app lo deduzca del título; elegir uno lo fija en la base.
export function CollectionIcon({
  id,
  title,
  source,
  value,
  pending,
  run,
}: {
  id: string;
  title: string;
  source: string;
  /** Icono guardado, o null si usa el automático. */
  value: string | null;
  pending: boolean;
  run: (action: () => Promise<Result>) => void;
}) {
  const t = useTranslations("Manage");
  const group = themeGroup(source) ?? "other";
  const shown: ThemeIconName = resolveThemeIcon(title, group, value);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3">
      <ThemeIcon name={shown} group={group} />
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm">
        <span className="font-medium">{t("collectionIcon")}</span>
        <select
          value={value ?? ""}
          disabled={pending}
          onChange={(e) => run(() => setCollectionIconAction(id, e.target.value === "" ? null : e.target.value))}
          className={cn(inputCls, "w-full")}
        >
          <option value="">{t("collectionIconAuto")}</option>
          {THEME_ICON_NAMES.map((n) => (
            <option key={n} value={n}>{THEME_ICON_LABELS[n]}</option>
          ))}
        </select>
        <span className="text-muted-foreground">{t("collectionIconHint")}</span>
      </label>
    </div>
  );
}
