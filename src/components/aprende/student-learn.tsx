import { ArrowRight, AudioLines, Check, ChevronRight, Heart, MessageSquareQuote, Paintbrush } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense, type CSSProperties } from "react";
import { Xiaomo } from "@/components/mascot";
import { THEME_GLYPH } from "@/components/student/theme-icon";
import { Link } from "@/i18n/navigation";
import { COLLECTIONS_SHOWN, LEVELS_SHOWN, collectionState, orderCollections, percent, studiedOf } from "@/lib/aprende-view";
import { continueTheme, startThemeHref } from "@/lib/practice-pick";
import type { LevelProgress } from "@/lib/student-progress";
import type { ThemeProgress } from "@/lib/student-practice";
import { cn } from "@/lib/utils";

// «Aprende» del alumno: una biblioteca para explorar, no un catálogo. Orden: encabezado,
// sigue aprendiendo, colecciones, niveles HSK, fundamentos y mi biblioteca. Cada bloque
// pide sus datos por separado (Suspense) y, si fallan, avisa solo él: la página sigue.
// Los números son siempre los reales: nada de progreso inventado.

/** Resultado de una carga que puede fallar sin tumbar la página. */
export type Loaded<T> = { ok: true; data: T } | { ok: false };
export const settle = <T,>(p: Promise<T>): Promise<Loaded<T>> => p.then((data) => ({ ok: true as const, data }), () => ({ ok: false as const }));

export type ChapterLink = { slug: string; title: string; minutes: number; group: "start" | "writing" };

const eyebrow = "text-xs tracking-widest text-muted-foreground uppercase";
const sectionTitle = "font-display text-2xl font-semibold";
const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const accent = (a: string) => ({ "--a": a }) as CSSProperties;
const OCHRE = "var(--dim-voc)";
const SAGE = "var(--dim-ctx)";
const MAUVE = "var(--dim-fon)";
const TERRACOTTA = "var(--dim-esc)";
const NEUTRAL = "var(--gold)";

function Bar({ done, doing, label, className }: { done: number; doing: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn("flex h-2 overflow-hidden rounded-full bg-border", className)}>
      <span className="learn-bar-done" style={{ width: `${done}%` }} />
      <span className="learn-bar-doing" style={{ width: `${doing}%` }} />
    </span>
  );
}

function BlockError({ message, retry }: { message: string; retry: string }) {
  return (
    <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
      {message}
      <Link href="/aprende" className={cn("rounded-lg px-3 py-2 font-medium text-primary hover:bg-muted", focusRing)}>{retry}</Link>
    </p>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-2xl bg-muted motion-safe:animate-pulse", className)} />;
}

/** A. Encabezado: la pregunta de la sección y una Xiaomo que estudia, pequeña para no empujar el contenido. */
export async function LearnHeader() {
  const t = await getTranslations("Learn");
  return (
    <header className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className={eyebrow}>{t("exploreEyebrow")}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{t("exploreTitle")}</h1>
        <p className="mt-2 max-w-md text-muted-foreground">{t("exploreIntro")}</p>
      </div>
      <Xiaomo expression="studying" size={128} eager className="size-24! shrink-0 sm:size-32!" />
    </header>
  );
}

/** B. Sigue aprendiendo: la colección empezada con actividad más reciente. Si no hay, no se pinta. */
async function Continue({ themes }: { themes: Promise<Loaded<ThemeProgress[]>> }) {
  const res = await themes;
  const theme = res.ok ? continueTheme(res.data) : null;
  if (!theme) return null;
  const t = await getTranslations("Learn");
  const counts = { total: theme.words, mastered: theme.mastered, inProgress: theme.inProgress };
  const studied = studiedOf(counts);
  return (
    <section aria-labelledby="learn-continue">
      <Link href={startThemeHref(theme.id)} style={accent(OCHRE)} className={cn("learn-panel learn-card flex items-center gap-4 rounded-2xl p-4", focusRing)}>
        <span lang="zh-Hans" aria-hidden className="learn-tile grid size-14 shrink-0 place-items-center rounded-xl font-hanzi text-3xl">{THEME_GLYPH[theme.icon]}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span>
            <span id="learn-continue" className={eyebrow}>{t("continueLabel")}</span>
            <span className="mt-1 line-clamp-2 block font-display text-lg font-semibold leading-snug">{theme.title}</span>
          </span>
          <span className="flex items-center gap-3">
            <Bar className="flex-1" done={percent(theme.mastered, theme.words)} doing={percent(theme.inProgress, theme.words)} label={t("levelProgressLabel", { mastered: theme.mastered, inProgress: theme.inProgress, total: theme.words })} />
            <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{t("studied", { done: studied, total: theme.words })}</span>
          </span>
        </span>
        <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </section>
  );
}

async function CollectionCard({ x }: { x: ThemeProgress }) {
  const t = await getTranslations("Learn");
  const counts = { total: x.words, mastered: x.mastered, inProgress: x.inProgress };
  const state = collectionState(counts);
  const studied = studiedOf(counts);
  return (
    <li>
      <Link href={startThemeHref(x.id)} style={accent(OCHRE)} className={cn("learn-panel learn-card relative flex h-full min-h-40 flex-col overflow-hidden rounded-2xl p-4", focusRing)}>
        <span lang="zh-Hans" aria-hidden className="learn-watermark absolute -top-2 -right-1 font-hanzi text-7xl leading-none">{THEME_GLYPH[x.icon]}</span>
        <span lang="zh-Hans" aria-hidden className="learn-tile grid size-11 place-items-center rounded-xl font-hanzi text-2xl">{THEME_GLYPH[x.icon]}</span>
        <span className="mt-3 line-clamp-2 font-display text-base leading-snug font-semibold [overflow-wrap:anywhere]">{x.title}</span>
        <span className="mt-auto flex flex-col gap-2 pt-3">
          {state === "done" ? (
            <span className="flex items-center gap-1.5 text-sm font-medium"><Check className="size-4 text-[var(--a)]" aria-hidden />{t("collectionDone")}</span>
          ) : state === "started" ? (
            <>
              <Bar done={percent(x.mastered, x.words)} doing={percent(x.inProgress, x.words)} label={t("levelProgressLabel", { mastered: x.mastered, inProgress: x.inProgress, total: x.words })} className="h-1.5" />
              <span className="text-sm text-muted-foreground tabular-nums">{t("studied", { done: studied, total: x.words })}</span>
            </>
          ) : (
            <span className="text-sm text-muted-foreground">{t("wordsCount", { n: x.words })}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

/** C. Colecciones: una selección con el orden de siempre (empezadas, nuevas, completas); el resto se despliega. */
async function Collections({ themes }: { themes: Promise<Loaded<ThemeProgress[]>> }) {
  const [t, res] = await Promise.all([getTranslations("Learn"), themes]);
  const grid = "grid grid-cols-2 gap-3 lg:grid-cols-3";
  let body: React.ReactNode;
  if (!res.ok) body = <BlockError message={t("blockError")} retry={t("blockRetry")} />;
  else if (res.data.length === 0) body = <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("collectionsEmpty")}</p>;
  else {
    const sorted = orderCollections(res.data);
    const rest = sorted.slice(COLLECTIONS_SHOWN);
    body = (
      <>
        <ul className={grid}>{sorted.slice(0, COLLECTIONS_SHOWN).map((x) => <CollectionCard key={x.id} x={x} />)}</ul>
        {rest.length > 0 && (
          <details className="group mt-3">
            <summary className={cn("flex min-h-12 cursor-pointer list-none items-center justify-center rounded-xl text-sm font-medium text-primary underline-offset-4 hover:bg-muted hover:underline [&::-webkit-details-marker]:hidden", focusRing)}>
              <span className="group-open:hidden">{t("collectionsMore", { n: rest.length })}</span>
              <span className="hidden group-open:inline">{t("collectionsLess")}</span>
            </summary>
            <ul className={cn(grid, "mt-3")}>{rest.map((x) => <CollectionCard key={x.id} x={x} />)}</ul>
          </details>
        )}
      </>
    );
  }
  return (
    <section id="colecciones" aria-labelledby="learn-collections" className="scroll-mt-20 space-y-4">
      <div>
        <h2 id="learn-collections" className={sectionTitle}>{t("collectionsTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("collectionsHint")}</p>
      </div>
      {body}
    </section>
  );
}

async function LevelRow({ l }: { l: LevelProgress }) {
  const [t, tw] = await Promise.all([getTranslations("Learn"), getTranslations("StudentWorkspace")]);
  const studied = studiedOf({ total: l.total, mastered: l.mastered, inProgress: l.inProgress });
  return (
    <li className="border-b border-border last:border-b-0">
      <Link href={`/estudiante/progreso?nivel=${l.level}`} className={cn("flex min-h-16 items-center gap-4 px-4 py-3 transition-colors hover:bg-[color-mix(in_srgb,var(--a)_10%,transparent)]", focusRing)}>
        <span className="min-w-16 shrink-0 font-display text-lg font-semibold whitespace-nowrap">{l.level === 7 ? tw("levelBand") : tw("levelName", { n: l.level })}</span>
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex items-baseline justify-between gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
            <span>{tw("levelCount", { done: studied, total: l.total })}</span>
            <span>{Math.round(percent(studied, l.total))} %</span>
          </span>
          <Bar done={percent(l.mastered, l.total)} doing={percent(l.inProgress, l.total)} label={t("levelProgressLabel", { mastered: l.mastered, inProgress: l.inProgress, total: l.total })} />
        </span>
        <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/** D. Por nivel HSK: HSK 1–3 a la vista; 4, 5, 6 y 7–9 detrás de un despliegue. */
async function Levels({ levels }: { levels: Promise<Loaded<LevelProgress[]>> }) {
  const [t, res] = await Promise.all([getTranslations("Learn"), levels]);
  let body: React.ReactNode;
  if (!res.ok) body = <BlockError message={t("blockError")} retry={t("blockRetry")} />;
  else if (res.data.length === 0) body = <p className="text-sm text-muted-foreground">{t("levelsEmpty")}</p>;
  else {
    const rest = res.data.slice(LEVELS_SHOWN);
    body = (
      <ul className="-mx-1 overflow-hidden rounded-xl border border-border bg-card/60">
        {res.data.slice(0, LEVELS_SHOWN).map((l) => <LevelRow key={l.level} l={l} />)}
        {rest.length > 0 && (
          <li>
            <details className="group">
              <summary className={cn("flex min-h-12 cursor-pointer list-none items-center justify-center border-t border-border px-4 text-sm font-medium text-primary hover:bg-muted [&::-webkit-details-marker]:hidden", focusRing)}>
                <span className="group-open:hidden">{t("levelsMore")}</span>
                <span className="hidden group-open:inline">{t("levelsLess")}</span>
              </summary>
              <ul className="border-t border-border">{rest.map((l) => <LevelRow key={l.level} l={l} />)}</ul>
            </details>
          </li>
        )}
      </ul>
    );
  }
  return (
    <section aria-labelledby="learn-levels" style={accent(SAGE)} className="learn-panel space-y-4 rounded-3xl p-5">
      <div>
        <h2 id="learn-levels" className={sectionTitle}>{t("levelsTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("levelsHint")}</p>
      </div>
      {body}
    </section>
  );
}

/** Fila de un panel: icono en ficha, título, subtítulo y flecha. Es la pieza común de Fundamentos y Mi biblioteca. */
function RowBody({ icon: Icon, accentColor, title, hint, end }: { icon: typeof Heart; accentColor: string; title: string; hint: string; end: React.ReactNode }) {
  return (
    <>
      <span aria-hidden style={accent(accentColor)} className="learn-tile grid size-14 shrink-0 place-items-center rounded-2xl"><Icon className="size-7" /></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-lg leading-snug font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground">{hint}</span>
      </span>
      {end}
    </>
  );
}

const rowBox = "rounded-2xl border border-border/70 bg-card/70";

async function Foundation({ accentColor, icon, title, hint, chapters }: { accentColor: string; icon: typeof Heart; title: string; hint: string; chapters: ChapterLink[] }) {
  const t = await getTranslations("Learn");
  return (
    <details style={accent(accentColor)} className={cn(rowBox, "group")} name="learn-foundations">
      <summary className={cn("flex min-h-20 cursor-pointer list-none items-center gap-4 rounded-2xl p-3 [&::-webkit-details-marker]:hidden", focusRing)}>
        <RowBody icon={icon} accentColor={accentColor} title={title} hint={`${hint} · ${t("readings", { n: chapters.length })}`} end={<ChevronRight className="size-5 shrink-0 text-[var(--a)] transition-transform group-open:rotate-90 motion-reduce:transition-none" aria-hidden />} />
      </summary>
      <ol className="border-t border-border/70 px-2 py-2">
        {chapters.map((c, i) => (
          <li key={c.slug}>
            <Link href={`/aprende/${c.slug}`} className={cn("flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[color-mix(in_srgb,var(--a)_10%,transparent)]", focusRing)}>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--a)_16%,transparent)] text-sm font-semibold tabular-nums">{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{c.title}</span>
                <span className="text-sm text-muted-foreground">{t("minutes", { n: c.minutes })}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** E. Fundamentos del chino: las lecturas de siempre, agrupadas y plegadas. El texto no se toca. */
export async function Foundations({ chapters }: { chapters: ChapterLink[] }) {
  const t = await getTranslations("Learn");
  const start = chapters.filter((c) => c.group === "start");
  const writing = chapters.filter((c) => c.group === "writing");
  return (
    <section aria-labelledby="learn-foundations" style={accent(MAUVE)} className="learn-panel space-y-4 rounded-3xl p-5">
      <div>
        <h2 id="learn-foundations" className={sectionTitle}>{t("foundationsTitle")}</h2>
        <p className="mt-1 max-w-xs text-muted-foreground">{t("foundationsHint")}</p>
      </div>
      <div className="flex flex-col gap-3">
        {start.length > 0 && <Foundation accentColor={TERRACOTTA} icon={AudioLines} title={t("pinyinGroupTitle")} hint={t("pinyinGroupHint")} chapters={start} />}
        {writing.length > 0 && <Foundation accentColor={OCHRE} icon={Paintbrush} title={t("charsGroupTitle")} hint={t("charsGroupHint")} chapters={writing} />}
      </div>
    </section>
  );
}

function LibraryRow({ icon, title, text, href, emptyLabel }: { icon: typeof Heart; title: string; text: string; href: string | null; emptyLabel: string }) {
  const chevron = <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />;
  return href ? (
    <Link href={href} className={cn(rowBox, "flex min-h-20 items-center gap-4 p-3 transition-colors hover:border-gold/60", focusRing)}>
      <RowBody icon={icon} accentColor={NEUTRAL} title={title} hint={text} end={chevron} />
    </Link>
  ) : (
    <Link href="#colecciones" className={cn(rowBox, "flex min-h-20 items-center gap-4 p-3 transition-colors hover:border-gold/60", focusRing)}>
      <RowBody icon={icon} accentColor={NEUTRAL} title={title} hint={`${text} ${emptyLabel}`} end={chevron} />
    </Link>
  );
}

/** F. Mi biblioteca: lo que el alumno guardó. Las mismas favoritas y frases de Perfil, sin duplicar datos. */
async function Library({ saved }: { saved: Promise<Loaded<{ words: number; sentences: number }>> }) {
  const [t, res] = await Promise.all([getTranslations("Learn"), saved]);
  return (
    <section aria-labelledby="learn-library" style={accent(NEUTRAL)} className="learn-panel space-y-4 rounded-3xl p-5">
      <div>
        <h2 id="learn-library" className={sectionTitle}>{t("libraryTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("libraryHint")}</p>
      </div>
      {res.ok ? (
        <div className="flex flex-col gap-3">
          <LibraryRow icon={Heart} title={t("favTitle")} text={res.data.words ? t("favCount", { n: res.data.words }) : t("favEmpty")} href={res.data.words ? "/estudiante?repaso=favoritas" : null} emptyLabel={t("favEmptyCta")} />
          <LibraryRow icon={MessageSquareQuote} title={t("savedSentencesTitle")} text={res.data.sentences ? t("savedSentencesCount", { n: res.data.sentences }) : t("savedSentencesEmpty")} href={res.data.sentences ? "/estudiante/frases" : null} emptyLabel={t("favEmptyCta")} />
        </div>
      ) : (
        <BlockError message={t("blockError")} retry={t("blockRetry")} />
      )}
    </section>
  );
}

export function StudentLearn({ themes, levels, saved, chapters }: { themes: Promise<Loaded<ThemeProgress[]>>; levels: Promise<Loaded<LevelProgress[]>>; saved: Promise<Loaded<{ words: number; sentences: number }>>; chapters: ChapterLink[] }) {
  return (
    <div className="flex flex-col gap-10">
      <LearnHeader />
      <Suspense fallback={<Skeleton className="h-24" />}><Continue themes={themes} /></Suspense>
      <Suspense fallback={<div className="grid grid-cols-2 gap-3 lg:grid-cols-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40" />)}</div>}><Collections themes={themes} /></Suspense>
      <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-8">
        <Suspense fallback={<Skeleton className="h-72" />}><Levels levels={levels} /></Suspense>
        <div className="flex flex-col gap-10 lg:gap-8">
          <Foundations chapters={chapters} />
          <Suspense fallback={<Skeleton className="h-48" />}><Library saved={saved} /></Suspense>
        </div>
      </div>
    </div>
  );
}
