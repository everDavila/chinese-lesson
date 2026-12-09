import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { RadioLab } from "@/components/lab/radio-lab";
import { EPISODE_FAMILIA, episodeItems, episodeMessage } from "@/lib/radio-episodes";
import characters from "../../../../../data/characters.json";

// Piloto «La radio de Xiaomo»: rediseño de Cazador de tonos (BRIEF-LA-RADIO.md). Se dibuja con
// el dedo el tono de un carácter que suena entre la estática de una radio. No toca la base ni
// guarda nada (el progreso y las insignias son la fase 2). La lógica vive en
// src/lib/tone-radio.ts; el episodio, en src/lib/radio-episodes.ts. La maqueta que lo precedió
// (sin código) sigue en public/lab-estaticos/la-radio/maqueta.html y su historia, en labs.ts.
export const metadata: Metadata = {
  title: "La radio de Xiaomo · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/la-radio">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Lab.items.la-radio");
  const items = episodeItems(EPISODE_FAMILIA, characters as Record<string, { pinyin: string[] }>);
  return (
    <>
      <RadioLab items={items} message={episodeMessage(EPISODE_FAMILIA)} />
      <p className="mx-auto w-full max-w-md px-4 pb-6 text-sm">
        <a href="/lab-estaticos/la-radio/maqueta.html" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          {t("openLink")}
        </a>
      </p>
      <LabHistory slug="la-radio" />
    </>
  );
}
