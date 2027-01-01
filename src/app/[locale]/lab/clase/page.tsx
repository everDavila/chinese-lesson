import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { ClassToday } from "@/components/lab/class-today";
import { LabHistory } from "@/components/lab/lab-history";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { closingOf, getClassSettings, getTodayClass, planToday } from "@/lib/class-data";
import { createClient } from "@/lib/supabase/server";

// Piloto de «Clase de hoy» (BRIEF-CLASE-DE-HOY.md): la sesión del día, decidida con reglas y hecha con los
// ejercicios de Practicar. Aquí abre con frases de oído y lleva la gramática en borrador; la que usa el alumno está en
// /estudiante/clase y se empieza desde Inicio. Pide sesión: parte de lo que el alumno ya sabe y guarda por dónde va.
export const metadata: Metadata = {
  title: "Clase de hoy · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/clase">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Today />
      </Suspense>
      <LabHistory slug="clase" />
    </>
  );
}

async function Today() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Tu clase de hoy</h1>
        <p className="text-muted-foreground">Se arma con lo que ya sabes y lo que te cuesta. Entra con tu cuenta para empezar.</p>
        <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
      </main>
    );
  }
  const [settings, stored] = await Promise.all([getClassSettings(), getTodayClass()]);
  const open = stored && !stored.finished ? stored : null;
  const [plans, closing] = await Promise.all([
    settings.startLevel && !open ? planToday(settings.startLevel, undefined, true) : [],
    stored?.finished ? closingOf(stored) : null,
  ]);
  return <ClassToday lab settings={settings} open={open} plans={plans} closing={closing} />;
}
