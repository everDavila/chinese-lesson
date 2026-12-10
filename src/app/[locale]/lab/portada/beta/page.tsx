import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, FlaskConical, Mail } from "lucide-react";
import { Xiaomo } from "@/components/mascot";
import { Link } from "@/i18n/navigation";
import { CONTACT, mailto } from "@/lib/contact";

// Maqueta: adónde lleva «Empieza a estudiar» mientras el espacio del alumno está en beta
// cerrada (pedido de Ever, 2026-12-10). Hoy /login no deja crear cuenta, así que el alumno pide
// acceso por correo a renshi@davila.uno, con asunto y preguntas ya escritos. Xiaomo estudiando
// (la pantalla es del estudio; bienvenida, uso permitido), quieto, grande. El estilo del botón va escrito aquí: `cta` vive en un
// módulo de cliente y, importado desde el servidor, no llega como texto.
export const metadata: Metadata = {
  title: "Beta cerrada · piloto · Renshi",
  robots: { index: false },
};

export default async function Page({ params }: PageProps<"/[locale]/lab/portada/beta">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("LabLanding");
  const tc = await getTranslations("Contact");
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-12 text-center sm:py-16">
      <Xiaomo expression="studying" size={208} eager />
      <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">{t("betaEyebrow")}</p>
      <h1 className="font-hanzi text-[clamp(2rem,6vw,2.75rem)] leading-tight font-semibold">{t("betaTitle")}</h1>
      <p className="text-lg text-muted-foreground">{t("betaText")}</p>
      <a href={mailto(tc("studentAccessSubject"), tc("studentAccessBody"))} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:w-auto">
        <Mail className="size-4" aria-hidden /> {t("betaCta")}
      </a>
      <p className="text-sm text-muted-foreground">
        {t("betaEmailHint")}{" "}
        <span className="font-medium text-foreground select-all">{CONTACT}</span>
      </p>
      <div className="mt-4 flex w-full flex-col gap-3 border-t border-border pt-6">
        <Link href="/lab" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 font-medium hover:bg-muted">
          <FlaskConical className="size-4" aria-hidden /> {t("betaLab")}
        </Link>
        <Link href="/login" className="inline-flex items-center justify-center gap-1 py-2 text-sm text-keyword-text underline-offset-4 hover:underline">
          {t("betaLogin")} <ArrowRight className="size-4" />
        </Link>
        <Link href="/lab/portada" className="py-2 text-sm text-muted-foreground underline-offset-4 hover:underline">
          {t("betaBack")}
        </Link>
      </div>
    </main>
  );
}
