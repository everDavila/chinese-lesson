import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Link } from "@/i18n/navigation";
import { CONTACT } from "@/lib/contact";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacidad">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Privacy" });
  return { title: `${t("title")} · Renshi` };
}

// Qué datos toca Renshi, para qué y con quién (2026-12-27). Cada apartado sale del código:
// cuenta (Supabase Auth), progreso (tablas student_*), clase (apodo y escritura), IA de
// Gramática, «Corregir mi chino» y «Conversa» (src/actions/grammar-ai.ts, free-correction.ts y conversa.ts → DeepSeek), voz (src/actions/pronunciation.ts →
// Azure), navegador (localStorage y cookie de sesión) y estadísticas (Vercel Web Analytics).
// Si cambia alguno de esos flujos, cambia esta página y su fecha. Enlazada desde el pie.
const SECTIONS = ["account", "practice", "classroom", "ai", "voice", "browser", "analytics", "providers", "minors", "rights"] as const;

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacidad">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Privacy");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-12 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-baseline gap-2">
          <span lang="zh-Hans" className="font-hanzi text-2xl font-semibold">认识</span>
          <span className="font-hanzi text-lg text-muted-foreground">Renshi</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </header>
      <h1 className="font-hanzi text-4xl font-semibold">{t("title")}</h1>
      <p className="text-muted-foreground">{t("intro", { email: CONTACT })}</p>
      <div className="flex flex-col gap-6">
        {SECTIONS.map((s) => (
          <section key={s} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{t(`${s}.title`)}</h2>
            <p className="leading-relaxed text-muted-foreground">{t(`${s}.text`, { email: CONTACT })}</p>
          </section>
        ))}
      </div>
      <p className="border-t border-border pt-4 text-sm text-muted-foreground">{t("updated")}</p>
    </main>
  );
}
