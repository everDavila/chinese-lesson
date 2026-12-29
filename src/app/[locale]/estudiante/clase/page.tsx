import { Suspense } from "react";
import type { Metadata } from "next";
import { getLocale, setRequestLocale } from "next-intl/server";
import { ClassToday } from "@/components/lab/class-today";
import { StudentShell } from "@/components/student/student-shell";
import { redirect } from "@/i18n/navigation";
import { closingOf, getClassSettings, getTodayClass, hasDrafts } from "@/lib/class-data";
import { requireProfile } from "@/lib/guard";

// «Clase de hoy» (BRIEF-CLASE-EN-INICIO.md). Se empieza desde Inicio y aquí se recorre. Por enlace directo y sin clase
// de hoy, lleva a Inicio: su tarjeta es la única portada. Sin gramática: sigue en borrador, en /lab/clase.
export const metadata: Metadata = {
  title: "Clase de hoy · Renshi",
  robots: { index: false },
};

export default function Page({ params }: PageProps<"/[locale]/estudiante/clase">) {
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <Today params={params} />
    </Suspense>
  );
}

async function Today({ params }: { params: PageProps<"/[locale]/estudiante/clase">["params"] }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const profile = await requireProfile("/estudiante/clase");
  const [settings, stored] = await Promise.all([getClassSettings(), getTodayClass()]);
  const open = stored && !stored.finished ? stored : null;
  if (open && hasDrafts(open.plan)) redirect({ href: "/lab/clase", locale: await getLocale() });
  if (!stored) redirect({ href: "/", locale: await getLocale() });
  const closing = stored?.finished ? await closingOf(stored) : null;
  return (
    <StudentShell name={profile.displayName}>
      <ClassToday settings={settings} open={open} plans={[]} closing={closing} />
    </StudentShell>
  );
}
