import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";

// «La radio de Xiaomo»: rediseño de Cazador de tonos. Aquí vive la MAQUETA jugable
// (public/lab-estaticos/la-radio/maqueta.html), no el juego: la voz es la del
// navegador, no guarda nada y los umbrales de acierto están sin calibrar. Cada
// versión de la maqueta suma una entrada a la historia (src/lib/labs.ts). Brief:
// BRIEF-LA-RADIO.md. El juego real se programa solo con GO de Ever.
export const metadata: Metadata = {
  title: "La radio de Xiaomo · maqueta · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/la-radio">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Lab.items.la-radio");
  const src = "/lab-estaticos/la-radio/maqueta.html";
  return (
    <>
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-6 sm:px-6">
        <h1 className="font-hanzi text-3xl font-semibold">{t("title")}</h1>
        <p className="max-w-prose text-muted-foreground">{t("summary")}</p>
        <p className="max-w-prose text-sm">{t("body")}</p>
        <iframe
          title={t("title")}
          src={src}
          className="h-[85vh] min-h-[640px] w-full rounded-lg border border-border bg-background"
        />
        <a href={src} target="_blank" rel="noreferrer" className="w-fit text-sm underline underline-offset-2">
          {t("openLink")}
        </a>
      </main>
      <LabHistory slug="la-radio" />
    </>
  );
}
