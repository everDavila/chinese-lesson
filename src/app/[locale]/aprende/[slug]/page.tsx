import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChapterSheet, ChapterSidebar, type TocGroup } from "@/components/aprende/chapter-nav";
import { AprendeFrame } from "@/components/aprende/frame";
import { Markdown, chapterSections } from "@/components/aprende/markdown";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { CHAPTERS, getChapter, listChapters, readingPosition, type Chapter as ChapterInfo } from "@/lib/aprende";
import { getProfile } from "@/lib/content";
import { listThemes } from "@/lib/student-practice";
import { cn } from "@/lib/utils";

// Un capítulo de «Lecturas», como artículo de revista: cabecera con un carácter
// protagonista, el texto en columna de lectura, el índice de todas las lecturas a
// mano (a la izquierda en pantallas anchas, en una hoja en el celular) y, al final,
// practicar y pasar al capítulo anterior o siguiente en el orden del índice.

const strip = (title: string) => title.replace(/^(?:Cap\.|Paso) \d+ · /, "");
const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

type Kind = "start" | NonNullable<ChapterInfo["dimension"]>;
const kindOf = (c: ChapterInfo): Kind => c.dimension ?? "start";
const ACCENT: Record<Kind, string> = { start: "var(--dim-voc)", sound: "var(--dim-fon)", read: "var(--dim-esc)", write: "var(--dim-esc)" };

/**
 * Con sesión, el capítulo vive dentro del marco del alumno o de la docente, que
 * trae su propio menú lateral y una cabecera fija: el índice baja bajo la cabecera
 * y solo va al lado desde xl; antes, el texto quedaba en ~420 px a 1024.
 */
const chapterBreakpoint = (inShell: boolean) => ({
  grid: inShell ? "xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-14" : "lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-14",
  aside: inShell ? "max-xl:hidden" : "max-lg:hidden",
});

export async function generateMetadata({ params }: PageProps<"/[locale]/aprende/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getChapter(slug);
  return { title: found ? `${strip(found.title)} · Lecturas · Renshi` : "Lecturas · Renshi", robots: { index: false } };
}

export default function Page({ params }: PageProps<"/[locale]/aprende/[slug]">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Chapter params={params} />
    </Suspense>
  );
}

async function Chapter({ params }: { params: PageProps<"/[locale]/aprende/[slug]">["params"] }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const found = getChapter(slug);
  if (!found) notFound();
  const t = await getTranslations("Learn");
  const profile = await getProfile();
  const { chapter } = found;
  const title = strip(found.title);
  const kind = kindOf(chapter);
  const { index, total, prev, next } = readingPosition(slug);
  const titles = new Map(listChapters().map((c) => [c.chapter.slug, strip(c.title)]));

  // Índice de todas las lecturas, en el mismo orden y grupos que la página de Lecturas.
  const groups: TocGroup[] = (["start", "sound", "read", "write"] as const).map((k) => ({
    key: k,
    label: t(`kind.${k}`),
    color: ACCENT[k],
    items: CHAPTERS.flatMap((c, i) => (kindOf(c) === k ? [{ slug: c.slug, n: i + 1, title: titles.get(c.slug) ?? c.slug }] : [])),
  }));
  const sections = chapterSections(found.body);
  const inShell = !!profile;
  const bp = chapterBreakpoint(inShell);
  const labels = { readings: t("title"), inThisArticle: t("inThisArticle"), open: t("openIndex"), close: t("closeIndex"), all: t("allReadings") };

  // Al final del capítulo: practicar su colección. Solo el alumno practica; sin
  // sesión se invita a entrar. La docente no ve el botón.
  let practiceHref: string | null = null;
  if (chapter.practiceTheme && profile?.role === "student") {
    const theme = (await listThemes()).find((th) => th.title === chapter.practiceTheme);
    if (theme) practiceHref = `/estudiante?fuente=tema-${theme.id}&n=20&ejercicio=tarjeta`;
  }
  const exercise = chapter.practiceExercise;
  if (exercise && profile?.role === "student") practiceHref = `/estudiante?ejercicio=${exercise}`;
  const practiceCta = (chapter.practiceTheme || exercise) && !profile ? "/login" : practiceHref;

  const neighbour = (c: ChapterInfo | undefined, dir: "prev" | "next") =>
    c ? (
      <Link
        href={`/aprende/${c.slug}`}
        style={{ "--a": ACCENT[kindOf(c)] } as CSSProperties}
        className={cn("group flex flex-col gap-1.5 rounded-2xl border border-border p-4 transition-colors hover:bg-card sm:p-5", dir === "next" && "sm:items-end sm:text-right", focusRing)}
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          {dir === "prev" && <ArrowLeft aria-hidden className="size-4" />}
          {t(dir === "prev" ? "prevShort" : "nextShort")} ·
          <span aria-hidden className="size-2 rounded-full bg-[var(--a)]" />
          {t(`kind.${kindOf(c)}`)}
          {dir === "next" && <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />}
        </span>
        <span className="font-display text-xl leading-snug font-semibold">{titles.get(c.slug)}</span>
        <span className="text-sm text-muted-foreground">{t("minutesShort", { n: c.minutes })}</span>
      </Link>
    ) : <span className="max-sm:hidden" />;

  return (
    <AprendeFrame profile={profile} chapter title={title} subtitle={t("minutes", { n: chapter.minutes })} crumbs={[{ label: t("title"), href: "/aprende" }, { label: title }]}>
      <div style={{ "--a": ACCENT[kind] } as CSSProperties} className={cn("grid gap-10", bp.grid)}>
        <div className={bp.aside}>
          <ChapterSidebar groups={groups} current={slug} sections={sections} labels={labels} inShell={inShell} />
        </div>

        <article className="min-w-0">
          <Link href="/aprende" className={cn("-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary hover:bg-muted", focusRing)}>
            <ArrowLeft aria-hidden className="size-4" />
            {t("title")}
          </Link>

          <header className="mt-4 grid gap-x-8 gap-y-3 border-b border-border pb-8 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-end">
            <p className="flex items-center gap-2 text-sm font-medium text-[var(--a)] sm:col-span-2">
              <span aria-hidden className="size-2 rounded-full bg-[var(--a)]" />
              {t(`kind.${kind}`)} · {t("chapterOf", { n: index + 1, total })}
            </p>
            {chapter.hanzi && (
              <div aria-hidden className="flex items-end gap-4 sm:flex-col sm:items-start sm:gap-2">
                <span lang="zh-Hans" className="font-hanzi text-[7.5rem] leading-[0.95] sm:text-[10rem]">{chapter.hanzi}</span>
                {chapter.hanziGloss && <span className="pb-3 font-display text-lg text-muted-foreground italic sm:pb-0">{chapter.hanziGloss}</span>}
              </div>
            )}
            <div className="flex flex-col gap-3">
              <h1 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">{title}</h1>
              {found.lede && <p className="max-w-[34em] font-display text-xl leading-relaxed font-normal text-foreground/85 italic">{found.lede}</p>}
              <p className="text-sm text-muted-foreground">{t("minutes", { n: chapter.minutes })}</p>
            </div>
          </header>

          <div className="mt-6 max-w-[68ch]">
            <Markdown source={found.body} />
          </div>

          <footer className="mt-14 flex flex-col gap-4">
            {practiceCta && (
              <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <p className="text-muted-foreground">{profile ? (exercise ? t("practiceExerciseHint") : t("practiceHint")) : exercise ? t("practiceExerciseLogin") : t("practiceLogin")}</p>
                <Link href={practiceCta} className={cn(buttonVariants({ size: "lg" }), "shrink-0")}>{profile ? (exercise ? t(`practiceExerciseCta.${exercise}`) : t("practiceCta")) : t("signIn")}</Link>
              </div>
            )}
            {chapter.labSlug && (
              <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <p className="text-muted-foreground">{t(`labHint.${chapter.labSlug}`)}</p>
                <Link href={`/lab/${chapter.labSlug}`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "shrink-0")}>{t(`labCta.${chapter.labSlug}`)}</Link>
              </div>
            )}
            <nav aria-label={t("chapters")} className="grid gap-3 sm:grid-cols-2">
              {neighbour(prev, "prev")}
              {neighbour(next, "next")}
            </nav>
            <Link href="/aprende" className={cn("inline-flex min-h-11 items-center self-center font-medium text-primary hover:underline", focusRing)}>{t("allReadings")}</Link>
          </footer>
        </article>
      </div>
      <div style={{ "--a": ACCENT[kind] } as CSSProperties}>
        <ChapterSheet groups={groups} current={slug} sections={sections} labels={labels} position={`${index + 1} / ${total}`} title={title} inShell={inShell} />
      </div>
    </AprendeFrame>
  );
}
