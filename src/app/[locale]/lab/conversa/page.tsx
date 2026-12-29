import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { ConversaLab } from "@/components/lab/conversa-lab";
import { LabHistory } from "@/components/lab/lab-history";
import { SCENES } from "@/lib/conversa-data";
import { getReadings } from "@/lib/correction-data";
import { parseLabLevel } from "@/lib/practice-sentences-data";
import { sentencePinyin } from "@/lib/sentence-pinyin";
import { createClient } from "@/lib/supabase/server";

// Piloto de «Conversa» (BRIEF-CONVERSA.md): escenas cortas con metas; la IA hace de la otra persona y corrige
// al final. ?nivel=1|2|3. Conversar pide sesión: cada respuesta cuesta y va con techo por alumno.
export const metadata: Metadata = {
  title: "Conversa · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/conversa">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Lab searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="conversa" />
    </>
  );
}

async function Lab({ searchParams }: { searchParams: PageProps<"/[locale]/lab/conversa">["searchParams"] }) {
  // Depende de la sesión: no se puede preparar antes.
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const scenes = SCENES.filter((s) => s.nivel === level);
  const readings = getReadings();
  const openers = Object.fromEntries(scenes.map((s) => [s.id, sentencePinyin(s.abre.zh, readings)]));
  return <ConversaLab key={level} level={level} scenes={scenes} openers={openers} signedIn={Boolean(data?.claims.sub)} />;
}
