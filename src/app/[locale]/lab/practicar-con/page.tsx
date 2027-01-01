import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { PracticeWithLab, type ContentGroup } from "@/components/lab/practice-with-lab";
import { PracticeMemory, PracticeMemoryFallback } from "@/components/student/practice-memory";
import "@/components/student/practice-hub.css";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { hskLevelCounts } from "@/lib/content";
import { replyLevels } from "@/lib/reply-practice";
import { getDecks } from "@/lib/student-decks";
import { countMistakes, getMistakesPlan } from "@/lib/student-mistakes";
import { listThemesWithProgress } from "@/lib/student-practice";
import { getBookmarkIds, getLevelProgress } from "@/lib/student-progress";
import { getDueWords, getStudentStats } from "@/lib/student-stats";
import { createClient } from "@/lib/supabase/server";

// Piloto «Practicar con» (propuesta Aprender/Practicar, 2027-01-01): la misma hoja de habilidades de Practicar, con el
// contenido elegido a la vista encima. Se elige una vez con qué palabras y cada casilla empieza ya con ellas. Los
// ejercicios son los de /estudiante: aquí solo cambia cómo se elige. Pide sesión: parte de lo que el alumno ya vio.
export const metadata: Metadata = {
  title: "Practicar con · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/practicar-con">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Practice />
      </Suspense>
      <div className="pt-6">
        <LabHistory slug="practicar-con" />
      </div>
    </>
  );
}

async function Memory() {
  const [dueCards, dueWrite, mistakes] = await Promise.all([getDueWords("recognize"), getDueWords("write"), countMistakes().catch(() => 0)]);
  return <PracticeMemory dueCards={dueCards} dueWrite={dueWrite} mistakes={mistakes} />;
}

async function Practice() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Practicar con</h1>
        <p className="text-balance text-muted-foreground">Eliges con qué palabras y después qué habilidad entrenar. Entra con tu cuenta para probarlo.</p>
        <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
      </main>
    );
  }

  const t = await getTranslations("StudentWorkspace");
  const [due, stats, mistakes, bookmarks, decks, themes, levels, counts] = await Promise.all([
    // Lo mismo que abre «Repasarlas»: hasta 30, como la cabecera.
    getDueWords("recognize"),
    getStudentStats(),
    getMistakesPlan().catch(() => null),
    getBookmarkIds(),
    getDecks().catch(() => []),
    listThemesWithProgress(),
    getLevelProgress("recognize").catch(() => []),
    hskLevelCounts(),
  ]);

  const words = (n: number) => `${n} ${n === 1 ? "palabra" : "palabras"}`;
  const mistakeIds = [...new Set((mistakes?.steps ?? []).flatMap((s) => ("senseId" in s ? [s.senseId] : [])))].slice(0, 60);

  const groups: ContentGroup[] = [
    {
      key: "hoy",
      label: "Para hoy",
      options: [
        { id: "hoy", title: "Lo que toca hoy", detail: due.length ? `${words(due.length)} en tu repaso` : "Tu repaso está al día", count: due.length, list: { repaso: "1" } },
        { id: "errores", title: "Mis errores", detail: mistakeIds.length ? `${words(mistakeIds.length)} en las que te equivocaste` : "Todavía no hay errores que practicar", count: mistakeIds.length, list: { repaso: "estas", palabras: mistakeIds.join(",") } },
        { id: "dificiles", title: "Las difíciles", detail: stats.hardIds.length ? `${words(stats.hardIds.length)} que te cuestan` : "Todavía no hay palabras difíciles", count: stats.hardIds.length, list: { repaso: "dificiles" } },
      ],
    },
    {
      key: "colecciones",
      label: "Colecciones",
      options: themes
        .map((th) => ({ th, seen: th.mastered + th.inProgress }))
        // Primero las que ya empezó, lo último que tocó arriba; luego el resto por nombre.
        .sort((a, b) => Number(b.seen > 0) - Number(a.seen > 0) || (b.th.lastAt ?? "").localeCompare(a.th.lastAt ?? "") || a.th.title.localeCompare(b.th.title, "es"))
        .map(({ th, seen }) => ({ id: `tema-${th.id}`, title: th.title, detail: seen ? `${seen} vistas de ${th.words}` : `${words(th.words)} · sin empezar`, count: th.words, source: `tema-${th.id}`, seen, total: th.words, started: seen > 0 })),
    },
    {
      key: "hsk",
      label: "Nivel HSK",
      options: [1, 2, 3, 4, 5, 6, 7].map((l) => {
        const p = levels.find((x) => x.level === l);
        const total = p ? p.total - p.dismissed : (counts[l] ?? 0);
        const seen = p ? p.mastered + p.inProgress : 0;
        return { id: `hsk-${l}`, title: l === 7 ? t("levelBand") : t("levelName", { n: l }), detail: seen ? `${seen} vistas de ${total}` : `${words(total)} · sin empezar`, count: total, source: `hsk-${l}`, seen, total, started: seen > 0 };
      }),
    },
    {
      key: "listas",
      label: "Mis listas",
      options: [
        { id: "favoritas", title: "Favoritas", detail: bookmarks.length ? words(bookmarks.length) : "Guarda palabras con el corazón", count: bookmarks.length, list: { repaso: "favoritas" } },
        ...decks.map((d) => ({ id: `mazo-${d.id}`, title: d.name, detail: `Mazo · ${words(d.senseIds.length)}`, count: d.senseIds.length, list: { repaso: "mazo", mazo: d.id } })),
      ],
    },
  ];

  return (
    <main className="pra-page">
      <div className="pra">
        <Suspense fallback={<PracticeMemoryFallback />}>
          <Memory />
        </Suspense>
        <PracticeWithLab groups={groups} replyLevel={replyLevels()[0]?.level ?? null} />
        <nav className="pra-foot" aria-label="Más">
          <Link href="/lab/aprende-guiado">¿Algo nuevo? Aprende con una sesión guiada</Link>
        </nav>
      </div>
    </main>
  );
}
