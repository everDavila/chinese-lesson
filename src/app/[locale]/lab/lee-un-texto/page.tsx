import { Suspense } from "react";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { ReadingEntry, ReadingText } from "@/components/lab/reading-lab";
import type { Reading } from "@/lib/reading";
import { toCard } from "@/lib/reading-list";
import data from "../../../../../contenido/lecturas/muestra.json";
import plan from "../../../../../contenido/lecturas/plan.json";

// Piloto de «Lee un texto corto» (BRIEF-LEE-TEXTOS.md): la lista por niveles y, con ?texto=<id>, un texto.
// En borrador. Sin sesión ni base; el avance se queda en el navegador.
export const metadata: Metadata = {
  title: "Lee un texto corto · piloto · Renshi",
  robots: { index: false },
};

const TEXTS: readonly Reading[] = data.texts;
const CARDS = TEXTS.map(toCard);
const PLANNED = plan.texts.map(({ level, title, titleEs }) => ({ level, title, titleEs }));

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/lee-un-texto">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Content searchParams={searchParams} />
      </Suspense>
      {/* Sin anclaje: es lo único común a la lista y al texto, y al volver el navegador correría la página para seguirlo. */}
      <div className="[overflow-anchor:none]">
        <LabHistory slug="lee-un-texto" />
      </div>
    </>
  );
}

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/lab/lee-un-texto">["searchParams"] }) {
  const { texto } = await searchParams;
  const text = TEXTS.find((t) => t.id === texto);
  return text ? <ReadingText key={text.id} text={text} cards={CARDS} /> : <ReadingEntry cards={CARDS} planned={PLANNED} />;
}
