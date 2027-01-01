import "./student-home.css";
import { ArrowRight } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { continueTheme, startThemeHref } from "@/lib/practice-pick";
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS } from "@/lib/student-progress";
import { homeSnapshot } from "@/lib/student-home-data";
import { HomeRefresher } from "./home-refresher";
import { InkCell } from "./class-sheet";
import { GoalLine } from "./goal-line";
import { StudentShell } from "./student-shell";
import { durationText } from "@/lib/weekly-summary";
import { THEME_GLYPH } from "./theme-icon";
import { HomeHead, TodayClass } from "./today-class";
import { WeekStreak } from "./week-streak";

// Inicio del alumno: su jornada personal, en el orden en que la vive. ¿Qué me toca hoy?
// ¿Dónde lo dejé? ¿Cómo voy? El catálogo de ejercicios vive en «Practicar» y el progreso
// detallado en «Perfil»; aquí solo hay un resumen y la puerta a cada uno.
// Móvil: una columna. Escritorio (lg): dos, la clase a la izquierda y las dos hojas de abajo
// («Para seguir» y «Tu ritmo», student-home.css) a la derecha.
// Mientras se consulta se ve un esqueleto (HomeSkeleton, en el bloque de la página); el
// contenido llega todo junto en cuanto están los datos (consultas en paralelo, ver
// student-home-data).
const bone = "bg-muted motion-safe:animate-pulse";
// Mientras HomeRefresher trae la foto nueva, las cifras que pueden haber cambiado no se
// muestran (ni la vieja ni un salto a la nueva): quedan como un hueso que late en su sitio.
// Los botones siguen funcionando.
const recalc = "group-data-[recalc=true]/home:rounded-md group-data-[recalc=true]/home:bg-muted group-data-[recalc=true]/home:text-transparent group-data-[recalc=true]/home:motion-safe:animate-pulse";
// Para bloques con dibujo (racha de la semana, meta del día): se atenúan y laten.
const recalcSoft = "transition-opacity group-data-[recalc=true]/home:opacity-40 group-data-[recalc=true]/home:motion-safe:animate-pulse";

export async function StudentHome({ name, userId }: { name: string; userId: string }) {
  const { takenAt } = await homeSnapshot();
  // Sin <Suspense> propio: todo el inicio espera en el bloque de la página (con su
  // esqueleto, ver HomeSkeleton). React muestra los <Suspense> en tandas de al menos
  // 300 ms; uno dentro de otro sumaba dos tandas y el inicio llegaba a los ~600 ms.
  // Los bloques leen una sola foto (student-home-data): el navegador la recuerda y, al
  // volver de una práctica, HomeRefresher trae la nueva por detrás.
  return (
    <StudentShell name={name}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
        <HomeRefresher takenAt={takenAt}>
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
            <TodaySection name={name} userId={userId} />
            <div className="ini">
              <ContinueSection />
              <RhythmSection />
            </div>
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
      <div aria-hidden className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className={cn(bone, "h-128")} />
        <div className="space-y-7">
          <SectionBone height="h-28" />
          <SectionBone height="h-80" />
        </div>
      </div>
    </main>
  );
}

/** Esqueleto de un bloque con título: la barra del título y la hoja. */
function SectionBone({ height }: { height: string }) {
  return (
    <div className="space-y-3">
      <div className={cn(bone, "h-6 w-40 rounded-md")} />
      <div className={cn(bone, height)} />
    </div>
  );
}

async function TodaySection(student: { name: string; userId: string }) {
  const [t, format, { dueCards, dueWrite, isNew, todayClass }] = await Promise.all([getTranslations("StudentWorkspace"), getFormatter(), homeSnapshot()]);
  // La acción principal: la clase de hoy. Si no se pudo armar, el repaso pendiente.
  if (todayClass) {
    return (
      <section aria-labelledby="today-title" className="cla cla-home">
        <TodayClass key={todayClass.state === "start" ? (todayClass.done?.id ?? "start") : todayClass.state} today={todayClass} dueCards={dueCards.length} dueWrite={dueWrite.length} isNew={isNew} {...student} />
      </section>
    );
  }
  const due = dueCards.length + dueWrite.length;
  const dueParts = [
    dueCards.length > 0 ? t("homeDueCards", { n: dueCards.length }) : null,
    dueWrite.length > 0 ? t("homeDueWrite", { n: dueWrite.length }) : null,
  ].filter((p): p is string => p !== null);
  return (
    <section aria-labelledby="today-title" className="cla cla-home">
      <HomeHead student={student} title={t(due > 0 ? "homeReviewTitle" : isNew ? "homeNewTitle" : "reviewUpToDate")} />
      <div className="cla-box cla-do">
        {due > 0 ? (
          <>
            <p className={cn("text-muted-foreground", recalc)}>{format.list(dueParts, { type: "conjunction" })}.</p>
            {dueCards.length > 0 && (
              <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={cn(buttonVariants({ size: "lg" }), "cla-go")}>
                <CountLabel text={t("memoryCardsBtn", { n: COUNT_MARK })} n={dueCards.length} />
              </Link>
            )}
            {dueWrite.length > 0 && (
              <Link href="/estudiante?repaso=1&ejercicio=escribir" className={cn(buttonVariants({ size: "lg", variant: dueCards.length > 0 ? "outline" : "default" }), "cla-go")}>
                <CountLabel text={t("memoryWriteBtn", { n: COUNT_MARK })} n={dueWrite.length} />
              </Link>
            )}
          </>
        ) : (
          <>
            <p>{t(isNew ? "homeNewText" : "reviewNone")}</p>
            <Link href={isNew ? "/aprende" : "/estudiante"} className={cn(buttonVariants({ size: "lg", variant: isNew ? "default" : "outline" }), "cla-go")}>{t(isNew ? "homeGoLearn" : "homeCaughtUpCta")}</Link>
          </>
        )}
      </div>
    </section>
  );
}

/** Lo que quedó abierto: la última colección y las palabras que cuestan. Sin nada de eso, no sale. */
async function ContinueSection() {
  const [t, { themes, stats }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  const theme = continueTheme(themes);
  if (!theme && stats.hardCount === 0) return null;
  return (
    <section aria-labelledby="continue-title">
      <h2 id="continue-title" className="ini-title">{t("homeContinueTitle")}</h2>
      <div className="ini-sheet">
        {theme && (
          <Row href={startThemeHref(theme.id)} glyph={THEME_GLYPH[theme.icon]} name={theme.title} hint={t("homeContinueLabel")} amount={t("levelCount", { done: theme.mastered, total: theme.words })} />
        )}
        {stats.hardCount > 0 && (
          <Row href="/estudiante?repaso=dificiles" glyph="练" name={t("homeReinforceTitle")} hint={t("homeReinforceText")} amount={t("classWords", { n: stats.hardCount })} />
        )}
      </div>
    </section>
  );
}

/** Un renglón que lleva a otra pantalla, con su carácter si abre un ejercicio. */
function Row({ href, glyph, name, hint, amount }: { href: string; glyph?: string; name: string; hint?: string; amount: string }) {
  return (
    <Link href={href} className="ini-row">
      {glyph && <span className="cla-cell"><InkCell>{glyph}</InkCell></span>}
      <span className="ini-name">{name}{hint && <small>{hint}</small>}</span>
      <span className="ini-amount"><span className={recalc}>{amount}</span></span>
      <ArrowRight aria-hidden />
    </Link>
  );
}

async function RhythmSection() {
  const [t, { streak, lastWeek, stats }] = await Promise.all([getTranslations("StudentWorkspace"), homeSnapshot()]);
  return (
    <section aria-labelledby="rhythm-title">
      <h2 id="rhythm-title" className="ini-title">{t("homeActivityTitle")}</h2>
      <div className="ini-sheet">
        <div className={recalcSoft}><WeekStreak streak={streak} /></div>
        <div className={recalcSoft}><GoalLine todayMs={streak.todayMs} goalMinutes={streak.goalMinutes ?? DEFAULT_GOAL_MINUTES} options={GOAL_OPTIONS} /></div>
        {lastWeek && <Row href="/estudiante/semana" name={t("homeLastWeek")} amount={t("homeLastWeekDetail", { days: lastWeek.days, time: durationText(lastWeek.minutes) })} />}
        {/* Solo cifras reales: quien aún no practica no las ve. El detalle está en Perfil. */}
        {stats.wordsPracticed > 0 && <Row href="/estudiante/perfil" name={t("homeWords")} amount={t("homeWordsDetail", { studied: stats.wordsPracticed, known: stats.wordsKnown })} />}
      </div>
    </section>
  );
}

// Texto de botón con su cifra aparte, para que al recalcular se oculte solo la cifra.
const COUNT_MARK = "\u2063";
function CountLabel({ text, n }: { text: string; n: number }) {
  const [before, after = ""] = text.split(COUNT_MARK);
  return <>{before}<span className={cn("inline-block min-w-[2ch] text-start", recalc)}>{n}</span>{after}</>;
}
