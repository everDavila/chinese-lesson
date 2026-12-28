import { ArrowRight } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { continueTheme, startThemeHref } from "@/lib/practice-pick";
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from "@/lib/student-progress";
import { homeSnapshot } from "@/lib/student-home-data";
import { HomeRefresher } from "./home-refresher";
import { StudentGreeting } from "./student-greeting";
import { DailyGoal } from "./daily-goal";
import { StudentShell } from "./student-shell";
import { durationText } from "@/lib/weekly-summary";
import { THEME_GLYPH } from "./theme-icon";
import { TodayClass } from "./today-class";
import { WeekStreak } from "./week-streak";

// Inicio del alumno: su jornada personal, en el orden en que la vive. ¿Qué me toca hoy?
// ¿Dónde lo dejé? ¿Cómo voy? El catálogo de ejercicios vive en «Practicar» y el progreso
// detallado en «Perfil»; aquí solo hay un resumen y la puerta a cada uno.
// Móvil: una columna. Escritorio (lg): dos columnas (hoy y continuar | ritmo y logros) y el
// refuerzo a todo el ancho.
// Mientras se consulta se ve un esqueleto (HomeSkeleton, en el bloque de la página); el
// contenido llega todo junto en cuanto están los datos (consultas en paralelo, ver
// student-home-data).
const eyebrow = "text-xs tracking-widest text-muted-foreground uppercase";
const sectionTitle = "font-display text-xl font-semibold";
const todayPanel = "rounded-2xl border border-gold/30 bg-[color-mix(in_srgb,var(--gold)_8%,var(--card))] p-5 lg:col-start-1 lg:row-start-1";
const bone = "rounded-2xl bg-muted motion-safe:animate-pulse";
// Mientras HomeRefresher trae la foto nueva, las cifras que pueden haber cambiado no se
// muestran (ni la vieja ni un salto a la nueva): quedan como un hueso que late en su sitio.
// Los botones siguen funcionando.
const recalc = "group-data-[recalc=true]/home:rounded-md group-data-[recalc=true]/home:bg-muted group-data-[recalc=true]/home:text-transparent group-data-[recalc=true]/home:motion-safe:animate-pulse";
// Para bloques con dibujo (racha de la semana, meta del día): se atenúan y laten.
const recalcSoft = "transition-opacity group-data-[recalc=true]/home:opacity-40 group-data-[recalc=true]/home:motion-safe:animate-pulse";

export async function StudentHome({ name, userId }: { name: string; userId: string }) {
  const [t, { takenAt }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  // Sin <Suspense> propio: todo el inicio espera en el bloque de la página (con su
  // esqueleto, ver HomeSkeleton). React muestra los <Suspense> en tandas de al menos
  // 300 ms; uno dentro de otro sumaba dos tandas y el inicio llegaba a los ~600 ms.
  // Los bloques leen una sola foto (student-home-data): el navegador la recuerda y, al
  // volver de una práctica, HomeRefresher trae la nueva por detrás.
  return (
    <StudentShell name={name}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
        <header className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className={eyebrow}>{t("homeEyebrow")}</p>
            <h1 className="mt-2 font-display text-2xl font-semibold sm:text-4xl">{t("greeting", { name })}</h1>
            <HomeIntro />
          </div>
          <StudentGreeting userId={userId} />
        </header>
        <HomeRefresher takenAt={takenAt}>
          <div className="grid gap-6 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-6">
            <TodaySection />
            <ContinueSection />
            <RhythmSection />
            <AchievedSection />
            <ReinforceSection />
          </div>
        </HomeRefresher>
      </main>
    </StudentShell>
  );
}

/**
 * Esqueleto del inicio mientras se lee la sesión y los datos. Lo ve cualquiera que entra
 * a «/» antes de saber si es alumno, docente o visita, así que es neutro: bloques grises
 * con la forma general, sin saludo ni mascota.
 */
export function HomeSkeleton() {
  return (
    <main aria-busy className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
      <div aria-hidden className="space-y-3">
        <div className={cn(bone, "h-4 w-40 rounded-md")} />
        <div className={cn(bone, "h-8 w-56 rounded-md")} />
        <div className={cn(bone, "h-5 w-64 rounded-md")} />
      </div>
      <div aria-hidden className="grid gap-6 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-6">
        <div className={cn(bone, "h-64 lg:col-start-1 lg:row-start-1")} />
        <SectionBone className="lg:col-start-1 lg:row-start-2" height="h-24" />
        <SectionBone className="lg:col-start-2 lg:row-start-1" height="h-40" />
        <SectionBone className="lg:col-start-2 lg:row-start-2" height="h-44" />
      </div>
    </main>
  );
}

/** Esqueleto de un bloque con título: la barra del título y la tarjeta. */
function SectionBone({ className, height }: { className: string; height: string }) {
  return (
    <div className={cn("space-y-3", className)}>
      <div className={cn(bone, "h-7 w-40 rounded-md")} />
      <div className={cn(bone, height)} />
    </div>
  );
}

async function HomeIntro() {
  const [t, { isNew }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  return <p className="mt-1 text-muted-foreground">{isNew ? t("homeIntroNew") : t("homeIntro")}</p>;
}

async function TodaySection() {
  const [t, format, { dueCards, dueWrite, isNew, todayClass }] = await Promise.all([getTranslations("StudentWorkspace"), getFormatter(), homeSnapshot()]);
  const due = dueCards.length + dueWrite.length;
  const hanzi = [...new Map([...dueCards, ...dueWrite].map((w) => [w.senseId, w.hanzi])).values()].slice(0, 6);
  const dueParts = [
    dueCards.length > 0 ? t("homeDueCards", { n: dueCards.length }) : null,
    dueWrite.length > 0 ? t("homeDueWrite", { n: dueWrite.length }) : null,
  ].filter((p): p is string => p !== null);
  // La acción principal: la clase de hoy. Si no se pudo armar, el repaso pendiente.
  if (todayClass) {
    return (
      <section aria-labelledby="today-title" className={todayPanel}>
        <TodayClass key={todayClass.state === "start" ? (todayClass.done?.id ?? "start") : todayClass.state} today={todayClass} dueCards={dueCards.length} dueWrite={dueWrite.length} isNew={isNew} />
      </section>
    );
  }
  return (
    <section aria-labelledby="today-title" className={todayPanel}>
      <p className={eyebrow}>{t("memoryToday")}</p>
      {due > 0 ? (
        <>
          <div className="mt-2 flex items-start justify-between gap-4">
            <h2 id="today-title" className="font-display text-2xl font-semibold text-gold">{t("homeReviewTitle")}</h2>
            <p className="shrink-0 text-right leading-none">
              <span className={cn("block font-display text-4xl font-semibold text-gold tabular-nums", recalc)}>{due}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{t("homePending", { n: due })}</span>
            </p>
          </div>
          <p lang="zh-Hans" aria-hidden className={cn("mt-4 flex justify-between gap-2 font-hanzi text-3xl text-foreground/80", recalc)}>
            {hanzi.map((h, i) => <span key={i}>{h}</span>)}
          </p>
          <p className={cn("mt-3 text-sm text-muted-foreground", recalc)}>{format.list(dueParts, { type: "conjunction" })}.</p>
          <div className="mt-4 flex flex-col gap-2">
            {dueCards.length > 0 && (
              <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "h-12 justify-between bg-seal px-5 text-base text-[oklch(0.991_0.01_87)] hover:bg-seal/90")}>
                <CountLabel text={t("memoryCardsBtn", { n: COUNT_MARK })} n={dueCards.length} />
                <ArrowRight className="size-5" aria-hidden />
              </Link>
            )}
            {dueWrite.length > 0 && (
              <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "h-12 text-base")}>
                <CountLabel text={t("memoryWriteBtn", { n: COUNT_MARK })} n={dueWrite.length} />
              </Link>
            )}
          </div>
        </>
      ) : isNew ? (
        <>
          <h2 id="today-title" className="mt-2 font-display text-2xl font-semibold text-gold">{t("homeNewTitle")}</h2>
          <p className="mt-1 text-muted-foreground">{t("homeNewText")}</p>
          <Link href="/aprende" className={cn(buttonVariants({ size: "lg" }), "mt-4 h-12 w-full justify-between bg-seal px-5 text-base text-[oklch(0.991_0.01_87)] hover:bg-seal/90")}>
            {t("homeGoLearn")}
            <ArrowRight className="size-5" aria-hidden />
          </Link>
        </>
      ) : (
        <>
          <h2 id="today-title" className="mt-2 font-display text-2xl font-semibold text-gold">{t("reviewUpToDate")}</h2>
          <p className="mt-1 text-muted-foreground">{t("reviewNone")}</p>
          <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "mt-4 h-12 w-full text-base")}>{t("homeCaughtUpCta")}</Link>
        </>
      )}
    </section>
  );
}

async function ContinueSection() {
  const [t, { themes }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  const theme = continueTheme(themes);
  return (
    <section aria-labelledby="continue-title" className="space-y-3 lg:col-start-1 lg:row-start-2">
      <h2 id="continue-title" className={sectionTitle}>{t("homeContinueTitle")}</h2>
      {theme ? (
        <Link href={startThemeHref(theme.id)} className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-gold/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span lang="zh-Hans" aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-gold/20 font-hanzi text-3xl text-gold">{THEME_GLYPH[theme.icon]}</span>
          <span className="flex min-w-0 flex-1 flex-col gap-2">
            <span>
              <span className="block text-sm text-muted-foreground">{t("homeContinueLabel")}</span>
              <span className="mt-1 line-clamp-2 font-medium leading-snug">{theme.title}</span>
            </span>
            <span className="flex items-center gap-3">
              <span className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
                <span className="bg-primary" style={{ width: `${(theme.mastered / theme.words) * 100}%` }} />
                <span className="bg-primary/45" style={{ width: `${(theme.inProgress / theme.words) * 100}%` }} />
              </span>
              <span className={cn("shrink-0 text-sm text-muted-foreground tabular-nums", recalc)}>{t("levelCount", { done: theme.mastered, total: theme.words })}</span>
            </span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : (
        <Link href="/aprende" className="flex items-center gap-4 rounded-2xl border border-dashed border-border p-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t("homeContinueEmptyTitle")}</span>
            <span className="block text-sm text-muted-foreground">{t("homeContinueEmptyText")}</span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      )}
    </section>
  );
}

async function RhythmSection() {
  const [t, { streak, lastWeek }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  return (
    <section aria-labelledby="rhythm-title" className="space-y-3 lg:col-start-2 lg:row-start-1">
      <h2 id="rhythm-title" className={sectionTitle}>{t("homeActivityTitle")}</h2>
      <div className="divide-y divide-border rounded-2xl border border-border bg-card">
        <div className={cn("p-4", recalcSoft)}><WeekStreak streak={streak} bare /></div>
        <div className={cn("px-4 py-3", recalcSoft)}><DailyGoal todayMs={streak.todayMs} goalMinutes={streak.goalMinutes ?? DEFAULT_GOAL_MINUTES} options={GOAL_OPTIONS} bare /></div>
        {lastWeek && (
          <Link href="/estudiante/semana" className="flex min-h-14 items-center gap-3 rounded-b-2xl px-4 py-3 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{t("homeLastWeek")}</span>
              <span className="block text-sm text-muted-foreground tabular-nums">{t("homeLastWeekDetail", { days: lastWeek.days, time: durationText(lastWeek.minutes) })}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

async function AchievedSection() {
  const [t, { stats, isNew }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  // Lo que ya lograste: solo cifras reales; un estudiante nuevo no las ve.
  if (isNew) return null;
  const minutes = Math.round(stats.weekActiveMs / 60_000);
  return (
    <section aria-labelledby="achieved-title" className="space-y-3 lg:col-start-2 lg:row-start-2">
      <h2 id="achieved-title" className={sectionTitle}>{t("homeProgressTitle")}</h2>
      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <dd className={cn("font-display text-3xl font-semibold text-gold tabular-nums", recalc)}>{stats.wordsPracticed}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">{t("homeStudied")}</dt>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <dd className={cn("font-display text-3xl font-semibold text-gold tabular-nums", recalc)}>{stats.wordsKnown}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">{t("homeKnown")}</dt>
        </div>
        <div className="col-span-2 rounded-2xl border border-border bg-card p-4">
          <dd className={cn("font-display text-3xl font-semibold text-gold tabular-nums", recalc)}>{t("minutes", { n: minutes })}</dd>
          <dt className="mt-1 text-sm text-muted-foreground">{t("homeStudyTime")}</dt>
        </div>
      </dl>
      <Link href="/estudiante/perfil" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:text-primary">
        {t("homeSeeProgress")}
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

// Texto de botón con su cifra aparte, para que al recalcular se oculte solo la cifra.
const COUNT_MARK = "\u2063";
function CountLabel({ text, n }: { text: string; n: number }) {
  const [before, after = ""] = text.split(COUNT_MARK);
  return <>{before}<span className={cn("inline-block min-w-[2ch] text-start", recalc)}>{n}</span>{after}</>;
}

async function ReinforceSection() {
  const [t, { stats }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  // Refuerzo: solo si hay palabras que cuestan.
  if (stats.hardCount === 0) return null;
  return (
    <section aria-labelledby="reinforce-title" className="space-y-3 lg:col-span-2 lg:row-start-3">
      <h2 id="reinforce-title" className={sectionTitle}>{t("homeReinforceTitle")}</h2>
      <div className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-border p-4">
        <div className="min-w-0">
          <p className={cn("font-medium", recalc)}>{t("homeReinforceCount", { n: stats.hardCount })}</p>
          <p className="text-sm text-muted-foreground">{t("homeReinforceText")}</p>
          <Link href="/estudiante?repaso=dificiles" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:text-primary">
            {t("weakCta")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        <span lang="zh-Hans" aria-hidden className="shrink-0 font-hanzi text-5xl text-gold/80">练</span>
      </div>
    </section>
  );
}
