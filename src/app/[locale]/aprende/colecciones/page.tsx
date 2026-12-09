import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AprendeFrame } from "@/components/aprende/frame";
import { CollectionsExplorer } from "@/components/aprende/collections-explorer";
import { BlockError } from "@/components/aprende/student-learn";
import { BackButton } from "@/components/back-button";
import { THEME_GLYPH } from "@/components/student/theme-icon";
import { redirect } from "@/i18n/navigation";
import { parseCollectionFilter } from "@/lib/aprende-view";
import { familyOf } from "@/lib/collection-families";
import { getProfile } from "@/lib/content";
import { startThemeHref } from "@/lib/practice-pick";
import { listThemesWithProgress, type ThemeProgress } from "@/lib/student-practice";

// «Colecciones»: el catálogo completo, con buscador, filtros de progreso y familias temáticas.
// Solo para el alumno (la docente y el público no tienen avance que mostrar): el resto vuelve a Aprende.
export const metadata: Metadata = {
  title: "Colecciones · Renshi",
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/[locale]/aprende/colecciones">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Catalog params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Catalog({ params, searchParams }: { params: PageProps<"/[locale]/aprende/colecciones">["params"]; searchParams: PageProps<"/[locale]/aprende/colecciones">["searchParams"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await getProfile();
  if (profile?.role !== "student") return redirect({ href: "/aprende", locale });
  const [t, sp] = await Promise.all([getTranslations("Learn"), searchParams]);
  const filter = parseCollectionFilter(typeof sp.filtro === "string" ? sp.filtro : undefined);
  let themes: ThemeProgress[] | null = null;
  try {
    themes = await listThemesWithProgress();
  } catch {
    themes = null;
  }
  return (
    <AprendeFrame profile={profile} wide title={t("collectionsPageTitle")} crumbs={[{ label: t("collectionsPageTitle") }]}>
      <div className="flex flex-col gap-6">
        <header>
          <BackButton fallback="/aprende" label={t("back")} className="mb-2" />
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">{t("collectionsPageTitle")}</h1>
          {themes && <p className="mt-1 text-muted-foreground">{t("collectionsPageCount", { n: themes.length })}</p>}
        </header>
        {themes ? (
          <CollectionsExplorer
            initialFilter={filter}
            items={themes.map((x) => ({ id: x.id, title: x.title, words: x.words, mastered: x.mastered, inProgress: x.inProgress, glyph: THEME_GLYPH[x.icon], href: startThemeHref(x.id), family: familyOf(x.title) }))}
          />
        ) : (
          <BlockError message={t("blockError")} retry={t("blockRetry")} />
        )}
      </div>
    </AprendeFrame>
  );
}
