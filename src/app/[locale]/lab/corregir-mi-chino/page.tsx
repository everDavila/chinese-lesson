import { randomInt } from "node:crypto";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { FreeCorrectionLab } from "@/components/lab/free-correction-lab";
import { LabHistory } from "@/components/lab/lab-history";
import { buildTasks, withSenses } from "@/lib/correction-data";
import { seededRng } from "@/lib/pairing";
import { parseLabLevel } from "@/lib/practice-sentences-data";
import { getSeenWords } from "@/lib/student-practice";
import { createClient } from "@/lib/supabase/server";

// Piloto de «Corregir mi chino» (BRIEF-CORREGIR-MI-CHINO.md): una frase propia con dos palabras, corregida
// por DeepSeek. ?nivel=1|2|3. Pide sesión: cada frase cuesta y va con techo por alumno.
export const metadata: Metadata = {
  title: "Corregir mi chino · piloto · Renshi",
  robots: { index: false },
};

const AMOUNT = 5;

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/corregir-mi-chino">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Lab searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="corregir-mi-chino" />
    </>
  );
}

async function Lab({ searchParams }: { searchParams: PageProps<"/[locale]/lab/corregir-mi-chino">["searchParams"] }) {
  // Cada visita arma otra tanda: esto no se puede preparar antes.
  await connection();
  const level = parseLabLevel((await searchParams).nivel);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const tasks = buildTasks(level, signedIn ? await getSeenWords() : new Set(), AMOUNT, seededRng(randomInt(2 ** 30)));
  return <FreeCorrectionLab level={level} signedIn={signedIn} tasks={signedIn ? await withSenses(tasks) : tasks} />;
}
