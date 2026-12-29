import { ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { startThemeHref } from "@/lib/practice-pick";
import type { ThemeProgress } from "@/lib/student-practice";
import { DifficultyBadge } from "./difficulty-badge";
import { ThemeIcon } from "./theme-icon";

const SHOWN = 6;
const DIFFICULTY_KEY = { basic: "difficultyBasic", intermediate: "difficultyIntermediate", advanced: "difficultyAdvanced" } as const;

// Colecciones del sistema con lo que lleva el alumno en cada una. Primero las que
// ya empezó (y no terminó), luego las nuevas y al final las completas; las que no
// caben se despliegan. Tocar una abre «Estudiar» con 20 palabras nuevas de ella.
export async function CollectionsList({ themes }: { themes: ThemeProgress[] }) {
  const t = await getTranslations("Learn");
  const tw = await getTranslations("StudentWorkspace");
  const rank = (x: ThemeProgress) => (x.mastered >= x.words ? 2 : x.mastered + x.inProgress > 0 ? 0 : 1);
  const sorted = themes.toSorted((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title));
  const row = (x: ThemeProgress) => {
    const done = (x.mastered / x.words) * 100;
    const doing = (x.inProgress / x.words) * 100;
    return (
      <li key={x.id} className="border-b border-border last:border-b-0">
        <Link href={startThemeHref(x.id)} className="flex min-h-16 items-center gap-4 p-4 transition-colors hover:bg-muted">
          <ThemeIcon name={x.icon} group={x.group} />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex items-center justify-between gap-3">
              <span className="truncate font-medium">{x.title}</span>
              {x.difficulty && <DifficultyBadge level={x.difficulty} label={tw(DIFFICULTY_KEY[x.difficulty])} />}
            </span>
            <span className="flex items-center gap-3">
              <span className="flex h-2 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
                <span className="bg-primary" style={{ width: `${done}%` }} />
                <span className="bg-primary/40" style={{ width: `${doing}%` }} />
              </span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{tw("levelWords", { done: x.mastered, total: x.words })}</span>
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      </li>
    );
  };
  return (
    <section aria-labelledby="collections-title" className="space-y-3">
      <div>
        <h2 id="collections-title" className="text-lg font-semibold">{t("collectionsTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("collectionsHint")}</p>
      </div>
      <ul className="overflow-hidden rounded-xl border border-border bg-card">
        {sorted.slice(0, SHOWN).map(row)}
        {sorted.length > SHOWN && (
          <li>
            <details className="group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center px-4 text-sm font-medium text-primary hover:bg-muted [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">{t("collectionsMore", { n: sorted.length - SHOWN })}</span>
                <span className="hidden group-open:inline">{t("collectionsLess")}</span>
              </summary>
              <ul className="border-t border-border">{sorted.slice(SHOWN).map(row)}</ul>
            </details>
          </li>
        )}
      </ul>
    </section>
  );
}
