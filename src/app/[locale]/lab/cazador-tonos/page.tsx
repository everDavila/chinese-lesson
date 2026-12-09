import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { ToneHuntLab } from "@/components/lab/tone-hunt-lab";
import { huntItems } from "@/lib/tone-hunt";
import level1 from "../../../../../contenido/hsk3-level1.json";
import level2 from "../../../../../contenido/hsk3-level2.json";

// Piloto «cazador de tonos»: se oye un carácter de HSK 1–2 y se caza su tono
// contra reloj. No toca la base. La lógica vive en src/lib/tone-hunt.ts.
export const metadata: Metadata = {
  title: "Cazador de tonos · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/cazador-tonos">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const items = huntItems([...level1.words, ...level2.words].filter((w) => w.hanzi && w.pinyin));
  return (
    <>
      <ToneHuntLab items={items} />
      <LabHistory slug="cazador-tonos" />
    </>
  );
}
