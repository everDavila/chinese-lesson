import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { XiaomoLab } from "@/components/lab/xiaomo-lab";
import { XiaomoExperienceLab } from "@/components/lab/xiaomo-experience-lab";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/lab/xiaomo">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Lab" });
  return { title: `${t("items.xiaomo.title")} · ${t("title")} · Renshi` };
}

// Piloto: banco de pruebas del componente <Xiaomo> (pack v0.8). No cambia
// ninguna pantalla de Renshi; solo permite probar poses, animaciones, tamaños,
// temas y casos de error antes de integrarlo.
export default async function XiaomoLabPage({
  params,
}: PageProps<"/[locale]/lab/xiaomo">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Lab");
  // Los textos de Experience salen de messages/*.json (los tres idiomas, para probarlos sin cambiar de página).
  const [es, en, zh] = await Promise.all((["es", "en", "zh"] as const).map(async (l) => { const m = (await import(`../../../../../messages/${l}.json`)).default; return { XiaomoExperience: m.XiaomoExperience, XiaomoPhrase: m.XiaomoPhrase }; }));
  const experience = { es, en, zh };
  return (
    <>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-4 py-10 sm:px-6">
        <header className="flex flex-col gap-3">
          <h1 className="font-hanzi text-3xl font-semibold">{t("items.xiaomo.title")}</h1>
          <p className="max-w-2xl text-muted-foreground">{t("items.xiaomo.body")}</p>
        </header>
        <XiaomoLab />
        <XiaomoExperienceLab messages={experience} />
      </main>
      <LabHistory slug="xiaomo" />
    </>
  );
}
