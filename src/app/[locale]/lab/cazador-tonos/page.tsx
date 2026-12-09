import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { ToneHuntLab } from "@/components/lab/tone-hunt-lab";
import { huntItems } from "@/lib/tone-hunt";
import level1 from "../../../../../contenido/hsk3-level1.json";
import level2 from "../../../../../contenido/hsk3-level2.json";
import meanings1 from "../../../../../contenido/significados-hsk1-sin-curar.json";
import meanings2 from "../../../../../contenido/significados-hsk2-sin-curar.json";

// Piloto «cazador de tonos»: se oye un carácter de HSK 1–2 y se caza su tono
// contra reloj. No toca la base. La lógica vive en src/lib/tone-hunt.ts. Los
// significados son los del borrador sin curar (Gushi, CC BY-SA 4.0), como en el
// piloto de Quiz: solo salen en la corrección y con el aviso de que no están revisados.
export const metadata: Metadata = {
  title: "Cazador de tonos · piloto · Renshi",
  robots: { index: false },
};

// Primera parte del significado («amar; gustar mucho» → «amar»), por pinyin y, si no, por hanzi.
function meaningOf(): (hanzi: string, pinyin: string) => string | undefined {
  const all = [...meanings1.meanings, ...meanings2.meanings];
  const exact = new Map(all.map((m) => [`${m.hanzi}|${m.pinyin}`, m.meaningEs]));
  const byHanzi = new Map(all.map((m) => [m.hanzi, m.meaningEs]));
  return (hanzi, pinyin) => (exact.get(`${hanzi}|${pinyin}`) ?? byHanzi.get(hanzi))?.split(/[;；]/)[0].trim() || undefined;
}

export default async function Page({ params }: PageProps<"/[locale]/lab/cazador-tonos">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const meaning = meaningOf();
  const items = huntItems(
    [...level1.words, ...level2.words].filter((w) => w.hanzi && w.pinyin).map((w) => ({ hanzi: w.hanzi, pinyin: w.pinyin, meaning: meaning(w.hanzi, w.pinyin) })),
  );
  return (
    <>
      <ToneHuntLab items={items} />
      <LabHistory slug="cazador-tonos" />
    </>
  );
}
