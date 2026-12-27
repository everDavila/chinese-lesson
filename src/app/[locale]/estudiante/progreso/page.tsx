import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StudentShell } from "@/components/student/student-shell";
import { BackButton } from "@/components/back-button";
import { buttonVariants } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { requireProfile } from "@/lib/guard";
import { getLevelWords, LEVELS, type WordStatus } from "@/lib/student-progress";
import { DEFAULT_AMOUNT } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Progreso · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/estudiante/progreso">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Tracker params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const TILE: Record<WordStatus, string> = {
  none: "bg-muted text-muted-foreground",
  progress: "bg-rating-2 text-black",
  mastered: "bg-rating-3 text-black",
  known: "border-2 border-rating-3 text-foreground",
  dismissed: "border border-dashed border-muted-foreground text-muted-foreground",
};
const DOT: Record<WordStatus, string> = {
  none: "bg-border",
  progress: "bg-rating-2",
  mastered: "bg-rating-3",
  known: "border-2 border-rating-3",
  dismissed: "border border-dashed border-muted-foreground",
};
const STATUSES = ["none", "progress", "mastered", "known", "dismissed"] as const;
const PENDING_RANK: Record<WordStatus, number> = { progress: 0, none: 1, mastered: 2, known: 3, dismissed: 4 };
const STATUS_KEY = { none: "statusNone", progress: "statusProgress", mastered: "statusMastered", known: "statusKnown", dismissed: "statusDismissed" } as const;
/** Por encima de este tamaño el nivel abre en vista de puntos. */
const BIG_LEVEL = 1000;
/** Fichas por página en la vista de palabras. */
const PAGE_SIZE = 500;

async function Tracker({
  params,
  searchParams,
}: {
  params: PageProps<"/[locale]/estudiante/progreso">["params"];
  searchParams: PageProps<"/[locale]/estudiante/progreso">["searchParams"];
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile();
  const t = await getTranslations("StudentWorkspace");
  const sp = await searchParams;
  const level = LEVELS.find((l) => String(l) === sp.nivel) ?? 1;
  const skill = sp.habilidad === "escribir" ? "write" : "recognize";
  const all = await getLevelWords(level, skill);
  // Niveles grandes (7–9: ~5 600 palabras) abren en puntos: las fichas con hanzi
  // traían 6,6 MB de fuente y una página de 84 000 px. Las palabras se paginan.
  const view = sp.vista === "puntos" || sp.vista === "palabras" ? sp.vista : "";
  const dots = view ? view === "puntos" : all.length > BIG_LEVEL;
  const count = (s: WordStatus) => all.filter((w) => w.status === s).length;
  const filter = STATUSES.find((x) => x === sp.estado) ?? null;
  const byPending = sp.orden === "faltan";
  // El orden por defecto es el del temario; «faltan» sube las que aún no sabe.
  const words = (filter ? all.filter((w) => w.status === filter) : all).toSorted((a, b) => (byPending ? PENDING_RANK[a.status] - PENDING_RANK[b.status] : 0));
  const pages = Math.max(1, Math.ceil(words.length / PAGE_SIZE));
  const pageNo = Math.min(pages, Math.max(1, Number.parseInt(String(sp.pagina ?? "1"), 10) || 1));
  const shown = dots ? words : words.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE);
  const base = { nivel: level, vista: view, habilidad: skill === "write" ? "escribir" : "", estado: filter ?? "", orden: byPending ? "faltan" : "", pagina: dots || pageNo === 1 ? "" : String(pageNo) };
  const href = (over: Partial<typeof base> = {}) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...base, pagina: "", ...over })) if (v !== "" && v !== undefined) q.set(k, String(v));
    return `/estudiante/progreso?${q}`;
  };
  // Desde aquí se aprende el nivel que se está mirando: palabras nuevas (Estudiar, o
  // Escribir en esa pestaña) y, si hay palabras a medias, un repaso de esas. Con el nivel
  // completo, solo el repaso. Misma práctica que en Practicar con ?fuente=hsk-N.
  const levelName = level === 7 ? t("levelBand") : t("levelName", { n: level });
  const practice = (q: Record<string, string>) => `/estudiante?${new URLSearchParams({ fuente: `hsk-${level}`, n: String(DEFAULT_AMOUNT), ...q })}`;
  const exercise = skill === "write" ? "escribir" : "tarjeta";
  const fresh = count("none");
  const learning = count("progress");
  // min-h-11: 44 px de alto táctil (antes 32–34 px).
  const pill = "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium transition-colors hover:bg-muted";

  return (
    <StudentShell name={profile.displayName}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
        <header className="space-y-1">
          <BackButton fallback="/" label={t("trackerBack")} />
          <h1 className="text-3xl font-semibold">{t("trackerTitle")}</h1>
        </header>

        <nav aria-label={t("skillLabel")} className="flex w-fit gap-1 rounded-full border border-border p-1">
          <Link href={href({ habilidad: "" })} aria-current={skill === "recognize" ? "page" : undefined} className={cn(pill, skill === "recognize" && "bg-primary text-primary-foreground hover:bg-primary")}>{t("skillRecognize")}</Link>
          <Link href={href({ habilidad: "escribir" })} aria-current={skill === "write" ? "page" : undefined} className={cn(pill, skill === "write" && "bg-primary text-primary-foreground hover:bg-primary")}>{t("skillWrite")}</Link>
        </nav>

        <nav aria-label={t("levelPicker")} className="flex flex-wrap gap-1">
          {LEVELS.map((l) => (
            <Link key={l} href={href({ nivel: l, vista: "" })} aria-current={l === level ? "page" : undefined} className={cn(pill, "border border-border", l === level && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
              {l === 7 ? t("levelBand") : t("levelName", { n: l })}
            </Link>
          ))}
        </nav>

        {all.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-6 text-muted-foreground">{t("trackerEmpty")}</p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground tabular-nums">
              {t("trackerSummary", { mastered: count("mastered") + count("known"), progress: count("progress"), none: count("none") + count("dismissed") })}
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href={fresh > 0 ? practice({ ejercicio: skill === "write" ? "escribir" : "estudiar" }) : practice({ ejercicio: exercise })}
                className={cn(buttonVariants({ size: "lg" }), "h-12 justify-between gap-3 px-5 text-base sm:min-w-72")}
              >
                {fresh > 0
                  ? t(skill === "write" ? "trackerWrite" : "trackerLearn", { level: levelName, n: Math.min(fresh, DEFAULT_AMOUNT) })
                  : t("trackerReviewLevel", { level: levelName })}
                <ArrowRight className="size-5 shrink-0" aria-hidden />
              </Link>
              {fresh > 0 && learning > 0 && (
                <Link href={practice({ ejercicio: exercise, vistas: "si" })} className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-12 px-5 text-base")}>
                  {t("trackerReviewSeen", { n: Math.min(learning, DEFAULT_AMOUNT) })}
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {STATUSES.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <span className={cn("size-3.5 rounded-sm", DOT[s])} aria-hidden /> {t(STATUS_KEY[s])}
                  </li>
                ))}
              </ul>
              <nav aria-label={t("viewLabel")} className="flex gap-1 rounded-full border border-border p-1">
                <Link href={href({ vista: "palabras" })} aria-current={!dots ? "page" : undefined} className={cn(pill, !dots && "bg-primary text-primary-foreground hover:bg-primary")}>{t("viewWords")}</Link>
                <Link href={href({ vista: "puntos" })} aria-current={dots ? "page" : undefined} className={cn(pill, dots && "bg-primary text-primary-foreground hover:bg-primary")}>{t("viewDots")}</Link>
              </nav>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <nav aria-label={t("filterLabel")} className="flex flex-wrap items-center gap-1">
                <span className="mr-1 text-muted-foreground">{t("filterLabel")}</span>
                <Link href={href({ estado: "" })} aria-current={!filter ? "page" : undefined} className={cn(pill, "border border-border", !filter && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>{t("filterAll")}</Link>
                {STATUSES.map((s) => (
                  <Link key={s} href={href({ estado: s })} aria-current={filter === s ? "page" : undefined} className={cn(pill, "border border-border", filter === s && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>{t(STATUS_KEY[s])}</Link>
                ))}
              </nav>
              <nav aria-label={t("orderLabel")} className="flex items-center gap-1">
                <span className="mr-1 text-muted-foreground">{t("orderLabel")}</span>
                <Link href={href({ orden: "" })} aria-current={!byPending ? "page" : undefined} className={cn(pill, "border border-border", !byPending && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>{t("orderSyllabus")}</Link>
                <Link href={href({ orden: "faltan" })} aria-current={byPending ? "page" : undefined} className={cn(pill, "border border-border", byPending && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>{t("orderPending")}</Link>
              </nav>
            </div>

            {shown.length === 0 && <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("filterNone")}</p>}

            {dots ? (
              <ul className="flex flex-wrap gap-1.5" lang="zh-Hans">
                {shown.map((w) => (
                  <li key={w.senseId} title={`${w.hanzi} · ${t(STATUS_KEY[w.status])}`} aria-label={`${w.hanzi}: ${t(STATUS_KEY[w.status])}`} className={cn("size-4 rounded-full", DOT[w.status])} />
                ))}
              </ul>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2" lang="zh-Hans">
                {shown.map((w) => (
                  <li key={w.senseId}>
                    {/* Cada ficha abre la palabra; ?volver conserva el nivel, filtro y orden del rastreador. */}
                    <Link
                      href={`/estudiante/palabra/${w.senseId}?volver=${encodeURIComponent(href({ pagina: base.pagina }))}`}
                      title={t(STATUS_KEY[w.status])}
                      aria-label={`${w.hanzi}: ${t(STATUS_KEY[w.status])}`}
                      className={cn("flex min-h-12 items-center justify-center rounded-lg px-1 py-2 text-center font-hanzi text-lg leading-tight transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", TILE[w.status])}
                    >
                      {w.hanzi}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {!dots && pages > 1 && (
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
      </main>
    </StudentShell>
  );
}
