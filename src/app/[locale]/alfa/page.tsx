import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, FlaskConical, Mail } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Xiaomo } from "@/components/mascot";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link } from "@/i18n/navigation";
import { CONTACT, mailto } from "@/lib/contact";

// Adónde va un estudiante desde la portada mientras su espacio está en alfa cerrada
// (2026-12-10, pedido de Ever): /login no deja crear cuenta, así que pide acceso por correo a
// renshi@davila.uno, con asunto y preguntas de nivel ya escritos. Mientras tanto, el
// Laboratorio está abierto a todos. Xiaomo estudiando (bienvenida, uso permitido), quieto.
// El estilo del botón va escrito aquí: `cta` de landing.tsx vive en un módulo de cliente y,
// importado desde el servidor, no llega como texto.
export async function generateMetadata({ params }: PageProps<"/[locale]/alfa">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "StudentAccess" });
  return { title: `${t("eyebrow")} · Renshi` };
}

export default async function Page({ params }: PageProps<"/[locale]/alfa">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("StudentAccess");
  const tc = await getTranslations("Contact");
  return (
    <div className="flex flex-1 flex-col bg-background">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-1 px-4 py-5 sm:gap-2 sm:px-6">
        <Link href="/" className="mr-auto flex shrink-0 items-baseline gap-2 whitespace-nowrap">
          <span lang="zh-Hans" className="font-hanzi text-2xl font-semibold">认识</span>
          <span className="hidden font-hanzi text-lg text-muted-foreground sm:inline">Renshi</span>
        </Link>
        <ThemeToggle />
        <LanguageSwitcher />
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center gap-6 px-4 py-8 text-center sm:py-12">
        <Xiaomo expression="studying" size={208} eager />
        <p className="text-xs font-medium tracking-widest text-muted-foreground uppercase">{t("eyebrow")}</p>
        <h1 className="font-hanzi text-[clamp(2rem,6vw,2.75rem)] leading-tight font-semibold">{t("title")}</h1>
        <p className="text-lg text-muted-foreground">{t("text")}</p>
        <a
          href={mailto(tc("studentAccessSubject"), tc("studentAccessBody"))}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:w-auto"
        >
          <Mail className="size-4" aria-hidden /> {t("cta")}
        </a>
        <p className="text-sm text-muted-foreground">
          {t("emailHint")} <span className="font-medium text-foreground select-all">{CONTACT}</span>
        </p>
        <div className="mt-4 flex w-full flex-col gap-3 border-t border-border pt-6">
          <Link href="/lab" className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3 font-medium hover:bg-muted">
            <FlaskConical className="size-4" aria-hidden /> {t("lab")}
          </Link>
          <Link href="/login" className="inline-flex items-center justify-center gap-1 py-2 text-sm text-keyword-text underline-offset-4 hover:underline">
            {t("login")} <ArrowRight className="size-4" />
          </Link>
          <Link href="/" className="py-2 text-sm text-muted-foreground underline-offset-4 hover:underline">
            {t("back")}
          </Link>
        </div>
      </main>
    </div>
  );
}
