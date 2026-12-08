import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { continueTheme, startThemeHref } from "@/lib/practice-pick";
import type { ThemeProgress } from "@/lib/student-practice";
import { ThemeIcon } from "./theme-icon";

// «Continuar donde lo dejaste»: el tema empezado con actividad más reciente, con su
// avance y un toque para seguir con 20 palabras nuevas. No se pinta si no hay uno.
export async function ContinueCard({ themes }: { themes: ThemeProgress[] }) {
  const theme = continueTheme(themes);
  if (!theme) return null;
  const t = await getTranslations("StudentWorkspace");
  const done = (theme.mastered / theme.words) * 100;
  const doing = (theme.inProgress / theme.words) * 100;
  return (
    <Link href={startThemeHref(theme.id)} className="flex items-center gap-4 rounded-xl bg-primary p-5 text-primary-foreground transition-opacity hover:opacity-90">
      <ThemeIcon name={theme.icon} group={theme.group} tone="onPrimary" className="size-14" />
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="text-sm opacity-80">{t("continueTitle")}</span>
        <span className="line-clamp-2 text-lg font-semibold leading-snug">{theme.title}</span>
        <span className="flex items-center gap-3">
          <span className="flex h-2 flex-1 overflow-hidden rounded-full bg-primary-foreground/25" aria-hidden>
            <span className="bg-primary-foreground" style={{ width: `${done}%` }} />
            <span className="bg-primary-foreground/50" style={{ width: `${doing}%` }} />
          </span>
          <span className="shrink-0 text-sm tabular-nums opacity-90">{t("levelWords", { done: theme.mastered, total: theme.words })}</span>
        </span>
      </span>
      <ArrowRight className="size-6 shrink-0" aria-hidden />
    </Link>
  );
}
