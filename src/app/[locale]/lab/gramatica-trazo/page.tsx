import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { GrammarTraceLab } from "@/components/lab/grammar-trace-lab";

// Piloto «Traza la pieza»: escribir a mano la pieza de gramática que falta en
// una frase de HSK 1. Datos en contenido/gramatica-trazo-hsk1.json; no toca la
// base. Brief: BRIEF-GRAMATICA-NIVELES.md.
export const metadata: Metadata = {
  title: "Traza la pieza · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/gramatica-trazo">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <GrammarTraceLab />
      <LabHistory slug="gramatica-trazo" />
    </>
  );
}
