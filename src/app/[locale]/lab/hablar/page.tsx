import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { SpeakingLab } from "@/components/lab/speaking-lab";

// Piloto «Dilo en chino»: se muestra una tarjeta y el alumno la dice en voz alta; Azure evalúa
// la pronunciación. Mide si Azure distingue tonos en zh-CN y cuánto audio gasta cada intento.
// No toca la base. Lógica en src/lib/speaking-check.ts; el envío a Azure, en src/actions/pronunciation.ts.
export const metadata: Metadata = {
  title: "Dilo en chino · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/hablar">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <SpeakingLab />
      <LabHistory slug="hablar" />
    </>
  );
}
