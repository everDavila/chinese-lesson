import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AprendeFrame } from "@/components/aprende/frame";
import { PublicLearn } from "@/components/aprende/public-learn";
import { StudentLearn, settle, type ChapterLink } from "@/components/aprende/student-learn";
import { Link } from "@/i18n/navigation";
import { listChapters, type Dimension } from "@/lib/aprende";
import { getProfile } from "@/lib/content";
import { getDecks } from "@/lib/student-decks";
import { getBookmarkIds, getLevelProgress, getSentenceBookmarkIds } from "@/lib/student-progress";
import { listThemesWithProgress } from "@/lib/student-practice";

// «Aprende» / «Lecturas»: cómo funciona el chino. Tres entradas: pública (sin
// cuenta) y docente comparten la página editorial; el alumno tiene su biblioteca. Borrador: no se indexa hasta que la docente lo revise.
export const metadata: Metadata = {
  title: "Aprende · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/aprende">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Index params={params} />
    </Suspense>
  );
}

async function Index({ params }: { params: PageProps<"/[locale]/aprende">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Learn");
  const profile = await getProfile();
  const all = listChapters();
  const isStudent = profile?.role === "student";
  if (isStudent) {
    // El alumno ve la biblioteca rediseñada: cada bloque pide sus datos (y falla) por separado.
    const chapterLinks: ChapterLink[] = all.map(({ chapter, title }) => ({
      slug: chapter.slug,
      title: title.replace(/^(?:Cap\.|Paso) \d+ · /, ""),
      minutes: chapter.minutes,
      group: chapter.group === "start" ? "start" : "writing",
    }));
    return (
      <AprendeFrame profile={profile} wide title={t("studentTitle")} crumbs={[{ label: t("studentTitle") }]}>
        <StudentLearn
          themes={settle(listThemesWithProgress())}
          levels={settle(getLevelProgress("recognize"))}
          saved={settle(Promise.all([getBookmarkIds(), getSentenceBookmarkIds(), getDecks()]).then(([w, s, d]) => ({ words: w.length, sentences: s.length, decks: d.map((x) => ({ id: x.id, name: x.name, count: x.senseIds.length })) })))}
          chapters={chapterLinks}
        />
      </AprendeFrame>
    );
  }
  // Sin cuenta y docente: «Lecturas», agrupadas por la dimensión del idioma que trabajan.
  const intro = all.find(({ chapter }) => !chapter.dimension);
  const groups: Record<Dimension, typeof all> = { sound: [], read: [], write: [] };
  for (const item of all) if (item.chapter.dimension) groups[item.chapter.dimension].push(item);
  const isTeacher = !!profile && !isStudent;
  return (
    <AprendeFrame profile={profile} bare title={t("title")} crumbs={[{ label: t("title") }]}>
      <PublicLearn
        intro={intro}
        groups={groups}
        showInvite={!profile}
        extra={isTeacher ? (
          <Link href="/aprende/pictogramas-lista" className="flex flex-col rounded-3xl border border-dashed border-border p-5 transition-colors hover:bg-muted">
            <span className="font-medium">{t("listTitle")}</span>
            <span className="text-sm text-muted-foreground">{t("listHint")}</span>
          </Link>
        ) : undefined}
      />
    </AprendeFrame>
  );
}
