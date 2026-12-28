import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { BackButton } from "@/components/back-button";
import { TrackerSearch } from "@/components/student/tracker-search";
import { TrackerWords } from "@/components/student/tracker-words";
import { getDecks } from "@/lib/student-decks";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { percent } from "@/lib/aprende-view";
import { requireProfile } from "@/lib/guard";
import { DEFAULT_AMOUNT } from "@/lib/practice-pick";
import { getLevelWords, LEVELS, type WordStatus } from "@/lib/student-progress";
import { STATUS_DOT } from "@/lib/tracker-status";
import { matchesQuery } from "@/lib/tracker-search";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Progreso · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/aprende/hsk/[nivel]">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Tracker params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// La leyenda es el filtro: cada estado con su color y su cifra. «Dominadas» junta las dominadas
// con práctica y las marcadas «Ya la sé» (el detalle está en la ficha de cada palabra).
const FILTERS = ["none", "progress", "mastered", "dismissed"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_KEY = { none: "chipNone", progress: "chipProgress", mastered: "chipMastered", dismissed: "chipDismissed" } as const;
const inFilter = (s: WordStatus, f: Filter) => (f === "mastered" ? s === "mastered" || s === "known" : s === f);
const PENDING_RANK: Record<WordStatus, number> = { progress: 0, none: 1, mastered: 2, known: 3, dismissed: 4 };
/** Por encima de este tamaño el nivel abre en vista de puntos. */
const BIG_LEVEL = 1000;
/** Palabras por página en el mapa y la lista. */
const PAGE_SIZE = 500;

async function Tracker({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/aprende/hsk/[nivel]">["params"];
  searchParams: PageProps<"/[locale]/aprende/hsk/[nivel]">["searchParams"];
}) {
  const { locale, nivel } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const t = await getTranslations("StudentWorkspace");
  const sp = await searchParams;
  // El nivel va en la ruta: /aprende/hsk/1. Los enlaces viejos (/estudiante/progreso?nivel=N)
  // llegan aquí por la redirección de next.config.ts.
  const level = LEVELS.find((l) => String(l) === nivel);
  if (!level) notFound();
  const skill = sp.habilidad === "escribir" ? "write" : "recognize";
  const [all, decks] = await Promise.all([getLevelWords(level, skill), getDecks().catch(() => [])]);
  // Niveles grandes (7–9: ~5 600 palabras) abren en puntos; el mapa y la lista se paginan.
  // «palabras» es el nombre viejo del mapa (enlaces guardados).
  const view = sp.vista === "lista" ? "list" : sp.vista === "puntos" ? "dots" : sp.vista === "mapa" || sp.vista === "palabras" ? "map" : all.length > BIG_LEVEL ? "dots" : "map";
  const count = (f: Filter) => all.filter((w) => inFilter(w.status, f)).length;
  const filter = FILTERS.find((x) => x === sp.estado) ?? (sp.estado === "known" ? "mastered" : null);
  const byPending = sp.orden === "faltan";
  // Búsqueda por hanzi, pinyin o significado: filtra antes de paginar (sirve en niveles grandes).
  const query = typeof sp.q === "string" ? sp.q.slice(0, 40) : "";
  // El orden por defecto es el del temario; «faltan» sube las que aún no sabe.
  const words = all.filter((w) => (!filter || inFilter(w.status, filter)) && matchesQuery(w, query)).toSorted((a, b) => (byPending ? PENDING_RANK[a.status] - PENDING_RANK[b.status] : 0));
  const pages = Math.max(1, Math.ceil(words.length / PAGE_SIZE));
  const pageNo = Math.min(pages, Math.max(1, Number.parseInt(String(sp.pagina ?? "1"), 10) || 1));
  const shown = view === "dots" ? words : words.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE);
  const base = {
    nivel: level,
    vista: view === "list" ? "lista" : view === "dots" ? "puntos" : sp.vista ? "mapa" : "",
    habilidad: skill === "write" ? "escribir" : "",
    estado: filter ?? "",
    orden: byPending ? "faltan" : "",
    pagina: view === "dots" || pageNo === 1 ? "" : String(pageNo),
    q: query,
  };
  const href = (over: Partial<typeof base> = {}) => {
    const q = new URLSearchParams();
    const { nivel: to, ...rest } = { ...base, pagina: "", ...over };
    for (const [k, v] of Object.entries(rest)) if (v !== "" && v !== undefined) q.set(k, String(v));
    return `/aprende/hsk/${to}${q.size ? `?${q}` : ""}`;
  };

  // Avance como en Aprende: empezadas (dominadas + en progreso) sobre el total del nivel.
  const mastered = count("mastered");
  const learning = count("progress");
  const fresh = count("none");
  const started = mastered + learning;
  // Desde aquí se aprende el nivel que se está mirando: palabras nuevas (Estudiar, o Escribir en
  // esa pestaña) y, si hay palabras a medias, un repaso de esas. Con el nivel completo, solo el
  // repaso. Misma práctica que en Practicar con ?fuente=hsk-N.
  const levelName = level === 7 ? t("levelBand") : t("levelName", { n: level });
  const practice = (q: Record<string, string>) => `/estudiante?${new URLSearchParams({ fuente: `hsk-${level}`, n: String(DEFAULT_AMOUNT), ...q })}`;
  const exercise = skill === "write" ? "escribir" : "tarjeta";

  // min-h-11: 44 px de alto táctil.
  const pill = "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-muted";
  const segment = "flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors";
  const segmentOn = "bg-card text-foreground shadow-sm dark:bg-background dark:ring-1 dark:ring-primary/60";
  const segmentOff = "text-muted-foreground hover:text-foreground";

  return (
    <StudentShell name={profile.displayName}>
      {/* Escritorio: el mapa a la izquierda y el panel de práctica fijo a la derecha. Celular: una
          columna, en este orden (cabecera, panel, mapa), para que el botón quede arriba. */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-x-8">
        <header className="min-w-0 space-y-3 lg:col-start-1">
          <BackButton fallback="/aprende" label={t("trackerBack")} />
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">{t("trackerEyebrow")}</p>
            <h1 className="mt-1 font-display text-4xl font-semibold">{levelName}</h1>
          </div>
          <nav aria-label={t("levelPicker")} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {LEVELS.map((l) => (
              <Link key={l} href={href({ nivel: l, vista: base.vista === "puntos" ? "" : base.vista, estado: "", q: "" })} aria-current={l === level ? "page" : undefined} className={cn(pill, "border border-border", l === level && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
                {l === 7 ? t("levelBand") : t("levelName", { n: l })}
              </Link>
            ))}
          </nav>
        </header>

        <aside aria-label={t("trackerTitle")} className="min-w-0 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
          <div className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <nav aria-label={t("skillLabel")} className="flex gap-1 rounded-xl bg-muted p-1">
              <Link href={href({ habilidad: "" })} aria-current={skill === "recognize" ? "page" : undefined} className={cn(segment, skill === "recognize" ? segmentOn : segmentOff)}>{t("skillRecognize")}</Link>
              <Link href={href({ habilidad: "escribir" })} aria-current={skill === "write" ? "page" : undefined} className={cn(segment, skill === "write" ? segmentOn : segmentOff)}>{t("skillWrite")}</Link>
            </nav>

            {all.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="flex items-baseline gap-2">
                    <span className="font-display text-4xl leading-none font-semibold text-gold tabular-nums">{started}</span>
                    <span className="text-sm text-muted-foreground">{t("trackerProgressOf", { total: all.length })}</span>
                  </p>
                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">{Math.round(percent(started, all.length))} %</span>
                </div>
                <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                  <span className="bg-rating-3" style={{ width: `${percent(mastered, all.length)}%` }} />
                  <span className="bg-rating-2" style={{ width: `${percent(learning, all.length)}%` }} />
                </div>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {t("trackerSummary", { mastered, progress: learning, none: fresh })}
                </p>
              </div>
            )}

            {all.length > 0 && (
              <div className="flex flex-col gap-2">
                <Link
                  href={fresh > 0 ? practice({ ejercicio: skill === "write" ? "escribir" : "estudiar" }) : practice({ ejercicio: exercise })}
                  className={cn(buttonVariants({ size: "lg" }), "h-auto min-h-12 justify-between gap-3 px-5 py-2 text-left text-base whitespace-normal")}
                >
                  {fresh > 0
                    ? t(skill === "write" ? "trackerWrite" : "trackerLearn", { level: levelName, n: Math.min(fresh, DEFAULT_AMOUNT) })
                    : t("trackerReviewLevel", { level: levelName })}
                  <ArrowRight className="size-5 shrink-0" aria-hidden />
                </Link>
                {fresh > 0 && learning > 0 && (
                  <Link href={practice({ ejercicio: exercise, vistas: "si" })} className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-auto min-h-12 px-3 py-2 text-[0.9375rem] whitespace-normal")}>
                    {t("trackerReviewSeen", { n: Math.min(learning, DEFAULT_AMOUNT) })}
                  </Link>
                )}
              </div>
            )}
          </div>
        </aside>

        <section aria-labelledby="map-title" className="min-w-0 space-y-4 lg:col-start-1">
          {all.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-muted-foreground">{t("trackerEmpty")}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id="map-title" className="font-display text-2xl font-semibold">{t("trackerMapTitle")}</h2>
                  <p className="text-sm text-muted-foreground tabular-nums">{t("trackerShown", { n: words.length })}</p>
                </div>
                <nav aria-label={t("viewLabel")} className="flex w-full gap-1 rounded-xl bg-muted p-1 sm:w-auto">
                  {([["map", "mapa", "viewMap"], ["list", "lista", "viewList"], ["dots", "puntos", "viewDots"]] as const).map(([v, param, key]) => (
                    <Link key={v} href={href({ vista: param })} aria-current={view === v ? "page" : undefined} className={cn(segment, "sm:flex-none", view === v ? segmentOn : segmentOff)}>{t(key)}</Link>
                  ))}
                </nav>
              </div>

              <TrackerSearch key={`${level}-${skill}`} initial={query} />

              <nav aria-label={t("filterLabel")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
                <Link href={href({ estado: "" })} aria-current={!filter ? "page" : undefined} className={cn(pill, "gap-2 border border-border", !filter && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
                  {t("chipAll")} <span className="tabular-nums opacity-75">{all.length}</span>
                </Link>
                {FILTERS.filter((f) => f !== "dismissed" || count(f) > 0).map((f) => (
                  <Link key={f} href={href({ estado: f })} aria-current={filter === f ? "page" : undefined} className={cn(pill, "gap-2 border border-border", filter === f && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
                    <span aria-hidden className={cn("size-3 rounded-full", STATUS_DOT[f])} />
                    {t(FILTER_KEY[f])} <span className="tabular-nums opacity-75">{count(f)}</span>
                  </Link>
                ))}
              </nav>

              <div className="flex items-center gap-1 text-sm">
                <span className="mr-1 text-muted-foreground">{t("orderLabel")}</span>
                <Link href={href({ orden: "" })} aria-current={!byPending ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-lg px-3 underline-offset-4 hover:underline", !byPending ? "font-semibold text-foreground" : "text-muted-foreground")}>{t("orderSyllabus")}</Link>
                <Link href={href({ orden: "faltan" })} aria-current={byPending ? "page" : undefined} className={cn("inline-flex min-h-11 items-center rounded-lg px-3 underline-offset-4 hover:underline", byPending ? "font-semibold text-foreground" : "text-muted-foreground")}>{t("orderPending")}</Link>
              </div>

              {shown.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("filterNone")}</p>}

              {view === "dots" ? (
                <ul className="flex flex-wrap gap-1.5" lang="zh-Hans">
                  {shown.map((w) => (
                    <li key={w.senseId} title={w.hanzi} aria-label={w.hanzi} className={cn("size-4 rounded-full", STATUS_DOT[w.status])} />
                  ))}
                </ul>
              ) : (
                <TrackerWords
                  view={view}
                  exercise={exercise}
                  decks={decks.map((d) => ({ id: d.id, name: d.name, count: d.senseIds.length }))}
                  backHref={href({ pagina: base.pagina })}
                  words={shown.map((w) => ({ senseId: w.senseId, hanzi: w.hanzi, pinyin: w.pinyin, meaning: (locale === "en" ? w.meaningEn || w.meaningEs : w.meaningEs || w.meaningEn), status: w.status }))}
                />
              )}

              {view !== "dots" && pages > 1 && (
                <nav aria-label={t("pageLabel")} className="flex items-center justify-between gap-2 text-sm">
                  {pageNo > 1 ? (
                    <Link href={href({ pagina: pageNo - 1 === 1 ? "" : String(pageNo - 1) })} className={cn(pill, "border border-border")}>← {t("pagePrev")}</Link>
                  ) : <span />}
                  <span className="text-muted-foreground tabular-nums">
                    {t("pageOf", { from: (pageNo - 1) * PAGE_SIZE + 1, to: Math.min(pageNo * PAGE_SIZE, words.length), total: words.length })}
                  </span>
                  {pageNo < pages ? (
                    <Link href={href({ pagina: String(pageNo + 1) })} className={cn(pill, "border border-border")}>{t("pageNext")} →</Link>
                  ) : <span />}
                </nav>
              )}
            </>
          )}
        </section>
      </main>
    </StudentShell>
  );
}
