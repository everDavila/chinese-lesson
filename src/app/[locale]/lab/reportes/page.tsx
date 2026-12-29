import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { ContentReports, type ContentReportRow } from "@/components/lab/content-reports";
import { requireTeacher } from "@/lib/guard";
import { createClient } from "@/lib/supabase/server";

// Reportes pendientes de las prácticas («Reportar», bandera del panel de resultado): docente,
// revisor o admin los leen y marcan «Resuelto». La lista la protege RLS; esto solo evita mostrarla
// vacía a un alumno. No se muestra quién reportó: para revisar el contenido no hace falta.
export const metadata: Metadata = {
  title: "Reportes de las prácticas · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/lab/reportes">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Reports params={params} />
    </Suspense>
  );
}

async function Reports({ params }: { params: PageProps<"/[locale]/lab/reportes">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireTeacher();
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("content_reports")
    .select("id, exercise, item_id, question, expected, answer, correct, reason, comment, created_at")
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(300);
  const list: ContentReportRow[] = (rows ?? []).map((r) => ({
    id: r.id,
    exercise: r.exercise,
    itemId: r.item_id,
    question: r.question,
    expected: r.expected,
    answer: r.answer,
    correct: r.correct,
    reason: r.reason,
    comment: r.comment,
    createdAt: r.created_at,
  }));
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Reportes de las prácticas</h1>
        <p className="text-sm text-muted-foreground">
          Preguntas que un alumno marcó con la bandera. Revisa el contenido y márcalo como resuelto. Primero lo más reciente.
        </p>
      </header>
      <ContentReports rows={list} />
    </main>
  );
}
