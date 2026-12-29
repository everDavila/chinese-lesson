import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { LastDoorLab } from "@/components/lab/last-door-lab";

// Piloto «La última puerta»: juego de hablar sobre «Dilo en chino». Brief en BRIEF-LA-ULTIMA-PUERTA.md;
// lógica en src/lib/last-door.ts; el envío a Azure, en src/actions/pronunciation.ts. No toca la base.
export const metadata: Metadata = {
  title: "La última puerta · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/la-ultima-puerta">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <LastDoorLab />
      <LabHistory slug="la-ultima-puerta" />
    </>
  );
}
