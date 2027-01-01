import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { setRequestLocale } from "next-intl/server";
import { ClassRequest } from "@/components/lab/class-request";
import { LabHistory } from "@/components/lab/lab-history";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getAskedLimits, getClassSettings, getTodayClass, getTopicCards } from "@/lib/class-data";
import { planMinutes } from "@/lib/class-plan";
import { createClient } from "@/lib/supabase/server";

// Piloto de «Pide tu clase» (BRIEF-PIDE-TU-CLASE.md): el alumno cuenta qué necesita, DeepSeek elige uno de los 100
// temas y la clase se arma con las reglas de siempre. Pide sesión: parte de lo que ya vio y cada pedido cuesta.
export const metadata: Metadata = {
  title: "Pide tu clase · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/pide-tu-clase">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <>
      <Suspense fallback={<main className="flex-1" aria-busy />}>
        <Request />
      </Suspense>
      <div className="pt-6">
        <LabHistory slug="pide-tu-clase" />
      </div>
    </>
  );
}

async function Request() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-display text-3xl font-semibold">Pide tu clase</h1>
        <p className="text-balance text-muted-foreground">Cuentas para qué quieres el chino y sale una clase de ese tema, con palabras que aún no viste. Entra con tu cuenta para empezar.</p>
        <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar</Link>
      </main>
    );
  }
  const [settings, stored, topics] = await Promise.all([getClassSettings(), getTodayClass(), getTopicCards()]);
  const limits = settings.startLevel ? await getAskedLimits(settings.startLevel) : null;
  return <ClassRequest settings={settings} topics={topics} limits={limits} openLeft={stored && !stored.finished ? planMinutes(stored.plan, stored.block) : null} />;
}
