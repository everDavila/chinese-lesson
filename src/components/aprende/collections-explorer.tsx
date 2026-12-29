"use client";

import { Check, ChevronRight, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";
import { Link } from "@/i18n/navigation";
import { COLLECTION_FILTERS, collectionState, filterCollections, percent, studiedOf, type CollectionFilter } from "@/lib/aprende-view";
import { ThemeTile } from "@/components/aprende/theme-card";
import { FAMILIES, type FamilyId } from "@/lib/collection-families";
import type { ThemeIconName } from "@/lib/theme-icons";
import { cn } from "@/lib/utils";

// Catálogo de colecciones: buscador, filtros de progreso y familias temáticas. Los datos
// llegan ya calculados del servidor (todas las colecciones; cientos caben sin paginar);
// aquí solo se filtra. El filtro se guarda en la URL (`?filtro=`) para que «atrás» no lo pierda.

export type ExplorerItem = { id: string; title: string; words: number; mastered: number; inProgress: number; icon: ThemeIconName; href: string; family: FamilyId };

const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const OCHRE = { "--a": "var(--dim-voc)" } as CSSProperties;
const FILTER_KEY = { all: "filterAll", started: "filterStarted", new: "filterNew", done: "filterDone" } as const;

export function CollectionsExplorer({ items, initialFilter }: { items: ExplorerItem[]; initialFilter: CollectionFilter }) {
  const t = useTranslations("Learn");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CollectionFilter>(initialFilter);
  const shown = filterCollections(items, filter, query);

  const pick = (f: CollectionFilter) => {
    setFilter(f);
    const url = new URL(window.location.href);
    if (f === "all") url.searchParams.delete("filtro");
    else url.searchParams.set("filtro", f);
    window.history.replaceState(window.history.state, "", url);
  };

  const families = FAMILIES.map((f) => ({ family: f, list: shown.filter((x) => x.family === f.id) })).filter((g) => g.list.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">{t("searchLabel")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            autoComplete="off"
            className={cn("h-12 w-full rounded-xl border border-input bg-card pr-4 pl-12 text-base placeholder:text-muted-foreground", focusRing)}
          />
        </label>
        <div role="group" aria-label={t("filtersLabel")} className="flex flex-wrap gap-2">
          {COLLECTION_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => pick(f)}
              className={cn("min-h-11 rounded-full border px-4 text-sm font-medium transition-colors", focusRing, filter === f ? "border-gold bg-gold/20 text-foreground" : "border-border bg-card text-muted-foreground hover:bg-muted")}
            >
              {t(FILTER_KEY[f])}
            </button>
          ))}
        </div>
        <p role="status" className="text-sm text-muted-foreground">{t("resultsCount", { n: shown.length })}</p>
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-border p-5">
          <p className="text-muted-foreground">{t("noResults")}</p>
          <button type="button" onClick={() => { setQuery(""); pick("all"); }} className={cn("min-h-11 rounded-lg px-3 text-sm font-medium text-primary hover:bg-muted", focusRing)}>{t("clearFilters")}</button>
        </div>
      ) : (
        families.map(({ family, list }) => (
          <section key={family.id} aria-labelledby={`fam-${family.id}`} style={OCHRE} className="learn-panel rounded-3xl p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-3">
              {/* Con ilustración de la familia (`art`) cabría aquí como fondo; mientras tanto, su hanzi. */}
              <span lang="zh-Hans" aria-hidden className="learn-tile grid size-12 shrink-0 place-items-center rounded-xl font-hanzi text-2xl">{family.hanzi}</span>
              <div className="min-w-0 flex-1">
                <h2 id={`fam-${family.id}`} className="font-display text-xl font-semibold">{t(`family${family.id[0].toUpperCase()}${family.id.slice(1)}Title` as "familyEssentialTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t(`family${family.id[0].toUpperCase()}${family.id.slice(1)}Hint` as "familyEssentialHint")}</p>
              </div>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{t("topicsCount", { n: list.length })}</span>
            </div>
            <ul className="overflow-hidden rounded-2xl border border-border/70 bg-card/70">
              {list.map((x) => {
                const counts = { total: x.words, mastered: x.mastered, inProgress: x.inProgress };
                const state = collectionState(counts);
                return (
                  <li key={x.id} className="border-b border-border/70 last:border-b-0">
                    <Link href={x.href} className={cn("flex min-h-16 items-center gap-3 px-3 py-2.5 transition-colors hover:bg-[color-mix(in_srgb,var(--a)_10%,transparent)]", focusRing)}>
                      <ThemeTile title={x.title} icon={x.icon} className="size-10 text-xl" />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="truncate font-medium">{x.title}</span>
                        {state === "done" ? (
                          <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Check className="size-4 text-[var(--a)]" aria-hidden />{t("collectionDone")}</span>
                        ) : state === "started" ? (
                          <span className="flex items-center gap-3">
                            <span role="img" aria-label={t("levelProgressLabel", { mastered: x.mastered, inProgress: x.inProgress, total: x.words })} className="flex h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-border">
                              <span className="learn-bar-done" style={{ width: `${percent(x.mastered, x.words)}%` }} />
                              <span className="learn-bar-doing" style={{ width: `${percent(x.inProgress, x.words)}%` }} />
                            </span>
                            <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">{t("studied", { done: studiedOf(counts), total: x.words })}</span>
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">{t("wordsCount", { n: x.words })}</span>
                        )}
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
