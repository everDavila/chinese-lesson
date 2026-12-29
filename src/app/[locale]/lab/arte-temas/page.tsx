import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { ThemeArtLab } from "@/components/lab/theme-art-lab";

// Piloto «arte-temas»: maqueta de la tarjeta ancha con ilustración para los temas,
// en claro y oscuro. No toca la base. El brief del arte vive en docs/BRIEF-ARTE-TEMAS.md.
export const metadata: Metadata = {
  title: "Arte de los temas · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/arte-temas">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <ThemeArtLab />
      <LabHistory slug="arte-temas" />
    </>
  );
}
