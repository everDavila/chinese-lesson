import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { GrammarLevelsLab } from "@/components/lab/grammar-levels-lab";

// Piloto «Gramática por niveles»: se entra por nivel y tema, y se practica (BRIEF-GRAMATICA-NIVELES.md).
// Datos en contenido/gramatica/hsk-<n>.json, en borrador; no toca la base.
export const metadata: Metadata = {
  title: "Gramática por niveles · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/gramatica-niveles">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <GrammarLevelsLab />
      <LabHistory slug="gramatica-niveles" />
    </>
  );
}
