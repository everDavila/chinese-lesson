import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { LabHistory } from "@/components/lab/lab-history";
import { WeekSummary } from "@/components/student/week-summary";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { EXAMPLE_WEEK, getWeek, requestedWeek } from "@/lib/student-week";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

// Piloto del «Resumen semanal» (BRIEF-RESUMEN-SEMANAL.md). ?semana=AAAA-MM-DD, cualquier día de una semana
// cerrada; ?ejemplo=1, una semana inventada. Sin sesión se ve el ejemplo. Solo lee.
export const metadata: Metadata = {
  title: "Resumen semanal · piloto · Renshi",
  robots: { index: false },
};

const PATH = "/lab/resumen-semanal";

export default async function Page({ params, searchParams }: PageProps<"/[locale]/lab/resumen-semanal">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="min-h-[70vh] flex-1" aria-busy />}>
        <Lab searchParams={searchParams} />
      </Suspense>
      <LabHistory slug="resumen-semanal" />
    </>
  );
}

async function Lab({ searchParams }: { searchParams: PageProps<"/[locale]/lab/resumen-semanal">["searchParams"] }) {
  await connection();
  const { semana, ejemplo } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const example = !signedIn || ejemplo === "1";
  const week = example
    ? EXAMPLE_WEEK
    : await getWeek(requestedWeek(typeof semana === "string" ? semana : undefined)).catch((e: unknown) => {
        console.error(e instanceof Error ? e.message : "Resumen semanal");
        return null;
      });

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-6">
      {example && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <strong>Ejemplo con datos inventados.</strong>{" "}
          <Link href={signedIn ? PATH : "/login"} className="underline underline-offset-4">{signedIn ? "Ver mi semana" : "Entra con tu cuenta para ver la tuya"}</Link>
        </p>
      )}
      {week ? <WeekSummary week={week} path={PATH} /> : <p role="alert">No se pudo leer tu semana. Vuelve a cargar la página.</p>}
      {!example && <Link href={`${PATH}?ejemplo=1`} className={cn(buttonVariants({ variant: "ghost" }), "min-h-11 self-start px-0 underline underline-offset-4")}>Ver un ejemplo de semana completa</Link>}
    </main>
  );
}
