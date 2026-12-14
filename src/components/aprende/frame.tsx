import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ManageShell, type Crumb } from "@/components/manage/shell";
import { StudentShell } from "@/components/student/student-shell";
import { ThemeToggle } from "@/components/theme-toggle";
import { BackButton } from "@/components/back-button";
import { Link } from "@/i18n/navigation";
import type { Profile } from "@/lib/content";
import { cn } from "@/lib/utils";

// Marco de «Aprende» según quién lea: el espacio del alumno, el de la docente
// o, sin sesión, una página pública sencilla con invitación a entrar.
export async function AprendeFrame({
  profile,
  title,
  subtitle,
  crumbs,
  back,
  wide,
  bare,
  chapter,
  children,
}: {
  profile: Profile | null;
  title: string;
  subtitle?: string;
  crumbs: Crumb[];
  /** Pantalla de reserva del botón «Volver» (alumno y sin sesión); la docente ya tiene migas. */
  back?: string;
  /** Alumno: sin cabecera de título (la página trae la suya) y con más ancho. */
  wide?: boolean;
  /** Sin sesión: sin cabecera de título ni invitación (la página trae las suyas) y a todo el ancho. */
  bare?: boolean;
  /** Capítulo de «Lecturas»: trae su cabecera y su índice; ancho para el índice lateral. */
  chapter?: boolean;
  children: React.ReactNode;
}) {
  const t = await getTranslations("Learn");
  const head = (
    <header>
      {back && <BackButton fallback={back} label={t("back")} className="mb-2" />}
      <h1 className="text-3xl font-semibold">{title}</h1>
      {subtitle && <p className="mt-1 text-muted-foreground">{subtitle}</p>}
    </header>
  );

  if (profile?.role === "student") {
    return (
      <StudentShell name={profile.displayName}>
        <main className={cn("mx-auto flex w-full flex-1 flex-col gap-6 px-4 sm:px-6", chapter ? "max-w-6xl py-5 sm:py-8" : wide ? "max-w-5xl py-5 sm:py-8" : "max-w-3xl py-8")}>
          {!wide && !chapter && head}
          <div>{children}</div>
        </main>
      </StudentShell>
    );
  }

  if (profile) {
    return (
      // Lecturas (índice y capítulo) traen su propia cabecera y su «← Lecturas»: sin migas ni título del marco, que los repetían.
      <ManageShell isAdmin={profile.role === "admin"} crumbs={bare || chapter ? [] : crumbs} title={bare || chapter ? null : title} subtitle={bare || chapter ? undefined : subtitle}>
        <div className={bare || chapter ? "w-full" : "max-w-3xl"}>{children}</div>
      </ManageShell>
    );
  }

  return (
    <main className={cn("mx-auto flex w-full flex-1 flex-col gap-6 px-4 py-8 sm:px-6", bare || chapter ? "max-w-6xl" : "max-w-3xl")}>
      <div className="flex items-center gap-3">
        <Link href="/" lang="zh-Hans" aria-label="Renshi" className="mr-auto font-hanzi text-2xl font-semibold">认识</Link>
        <ThemeToggle />
        <LanguageSwitcher />
        <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-muted">{t("signIn")}</Link>
      </div>
      {!bare && !chapter && head}
      <div>{children}</div>
      {!bare && !chapter && <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{t("publicInvite")}</p>}
    </main>
  );
}
