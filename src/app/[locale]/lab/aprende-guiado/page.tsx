import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { GuidedLearnLab, GuidedLearnPicker, type GuidedSource } from "@/components/lab/guided-learn-lab";
import { LabHistory } from "@/components/lab/lab-history";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getPracticeLesson } from "@/lib/lessons";
import { seededRng } from "@/lib/pairing";
import { continueTheme } from "@/lib/practice-pick";
import { getSpareCards } from "@/lib/practice-sentences-data";
import { fitSentences } from "@/lib/sentence-fit";
import { getClozeMaterial, getSeenWords, getSoundAlikes, listThemesWithProgress, planPractice } from "@/lib/student-practice";
import { getBookmarkIds, getLevelProgress, getSentenceBookmarkIds } from "@/lib/student-progress";
import { createClient } from "@/lib/supabase/server";

// Piloto «Aprende con sesión guiada» (propuesta Aprender/Practicar, 2027-01-01): elegir una colección o un nivel y
// aprender unas pocas palabras nuevas en tres pasos, Descubrir (la ficha de «Estudiar»), Comprender (Completar, la
// palabra dentro de una frase) y Aplicar (Emparejar y Escuchar), con cierre propio de Aprender. Los ejercicios son los de
// Practicar, encadenados como en «Clase de hoy» pero sin guardar una clase. Pide sesión: marca las palabras como vistas.
export const metadata: Metadata = {
  title: "Aprende con sesión guiada · piloto · Renshi",
  robots: { index: false },
};

/** Pocas palabras: la sesión entera (ficha y tres ejercicios) cabe en unos diez minutos. */
const WORDS = 6;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/aprende-guiado">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Guided searchParams={searchParams} />
      </Suspense>
      <div className="pt-6">
        <LabHistory slug="aprende-guiado" />
      </div>
    </>
  );
}

async function Guided({ searchParams }: { searchParams: PageProps<"/[locale]/lab/aprende-guiado">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const fuente = typeof sp.fuente === "string" ? sp.fuente : undefined;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Aprende con sesión guiada</h1>
        <p className="text-balance text-muted-foreground">Eliges un tema y aprendes unas pocas palabras en tres pasos: descubrir, comprender y aplicar. Entra con tu cuenta para probarlo.</p>
        <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
      </main>
    );
  }

  if (!fuente) {
    const [themes, levels] = await Promise.all([listThemesWithProgress(), getLevelProgress("recognize").catch(() => [])]);
    const next = continueTheme(themes);
    const themeSource = (th: (typeof themes)[number]): GuidedSource => ({ fuente: `tema-${th.id}`, title: th.title, seen: th.mastered + th.inProgress, total: th.words });
    const sources: GuidedSource[] = themes.filter((th) => th.mastered + th.inProgress < th.words && th.id !== next?.id).map(themeSource);
    // Solo los niveles con palabras por conocer.
    const hsk: GuidedSource[] = [1, 2, 3].map((l) => {
      const p = levels.find((x) => x.level === l);
      return { fuente: `hsk-${l}`, title: `HSK ${l}`, seen: p ? p.mastered + p.inProgress : 0, total: p ? p.total - p.dismissed : 0 };
    }).filter((s) => !s.total || s.seen < s.total);
    return <GuidedLearnPicker next={next ? themeSource(next) : null} hsk={hsk} themes={sources} />;
  }

  const plan = await planPractice(fuente, String(WORDS * 2), "recognize", false, true);
  if (!plan) return <GuidedLearnPicker next={null} hsk={[]} themes={[]} error="No encontré ese tema." />;
  const title = plan.title.replace(/ · \d+$/, "");
  const ids = plan.senseIds.slice(0, WORDS);
  if (!ids.length) return <GuidedLearnPicker next={null} hsk={[]} themes={[]} error={`Ya conociste todas las palabras de «${title}». Para entrenarlas, ve a Practicar.`} />;

  const [base, seenWords] = await Promise.all([getPracticeLesson(title, ids), getSeenWords().catch(() => new Set<string>())]);
  if (!base) return <GuidedLearnPicker next={null} hsk={[]} themes={[]} error="No pude armar la sesión. Prueba otra vez." />;
  const lesson = fitSentences(base, seenWords);
  const seed = randomInt(2 ** 30);
  const [cloze, ear, bookmarked, favorites] = await Promise.all([
    getClozeMaterial(lesson, seededRng(seed)),
    getSoundAlikes(lesson, seededRng(seed + 1), false),
    getBookmarkIds().catch(() => []),
    getSentenceBookmarkIds().catch(() => []),
  ]);
  return (
    <GuidedLearnLab
      key={ids.join(",")}
      fuente={fuente}
      title={title}
      lesson={lesson}
      seed={seed}
      cloze={cloze}
      spares={getSpareCards(lesson, seededRng(seed + 2))}
      ear={ear}
      bookmarked={bookmarked}
      favorites={favorites}
    />
  );
}
