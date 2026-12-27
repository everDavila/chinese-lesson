import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import data from "../../../../../../contenido/gramatica-hsk1-piloto.json" with { type: "json" };
import { GrammarReview, type ReviewRow } from "@/components/lab/grammar-review";
import { promptFingerprint } from "@/lib/grammar-ai";
import { flattenPoints, type GrammarPoint } from "@/lib/grammar-practice";
import { requireTeacher } from "@/lib/guard";
import { createClient } from "@/lib/supabase/server";

// Revisión de lo que dijo la IA en el piloto de gramática (BRIEF-GRAMATICA-IA.md): docente, revisor
// o admin confirman o corrigen cada veredicto, y la corrección vale para todos desde ese momento.
// Primero lo disputado y lo que más se repite. La lista la protege RLS; esto solo evita mostrarla
// vacía a un alumno.
export const metadata: Metadata = {
  title: "Gramática · revisión de la IA · Renshi",
  robots: { index: false },
};

const ITEMS = new Map(flattenPoints(data.points as GrammarPoint[]).map((it) => [it.prompt.id ?? "", it]));

export default function Page({ params }: PageProps<"/[locale]/lab/gramatica/revision">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Review params={params} />
    </Suspense>
  );
}

async function Review({ params }: { params: PageProps<"/[locale]/lab/gramatica/revision">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireTeacher();
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("grammar_ai_verdicts")
    .select("id, prompt_id, answer, prompt_hash, correct, same_meaning, explanation, suggested, status, seen, disputes")
    .order("disputes", { ascending: false })
    .order("seen", { ascending: false })
    .limit(300);
  const list: ReviewRow[] = (rows ?? []).map((r) => {
    const item = ITEMS.get(r.prompt_id);
    return {
      id: r.id,
      answer: r.answer,
      correct: r.correct,
      sameMeaning: r.same_meaning,
      explanation: r.explanation,
      suggested: r.suggested,
      status: r.status,
      seen: r.seen,
      disputes: r.disputes,
      prompt: item ? `${item.prompt.es} · ${item.prompt.hint}` : r.prompt_id,
      answers: item?.prompt.answers ?? [],
      // La consigna cambió desde que se guardó: este veredicto ya no se usa.
      stale: !item || promptFingerprint(item) !== r.prompt_hash,
    };
  });
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">Gramática: revisión de la IA</h1>
        <p className="text-sm text-muted-foreground">
          Frases que no estaban en la base y revisó la IA. Confirma o corrige: vale para todos los alumnos desde ese momento. Primero lo que alguien marcó y lo que más se repite.
        </p>
      </header>
      <GrammarReview rows={list} />
    </main>
  );
}
