import { ArrowRight, ChevronRight, Download, FlaskConical, Heart, LogOut, User } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { signOut } from "@/actions/auth";
import { settle, type Loaded } from "@/components/aprende/student-learn";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { percent, studiedOf } from "@/lib/aprende-view";
import { PERIODS, type Activity, type Period } from "@/lib/student-activity";
import { DEFAULT_GOAL_MINUTES, GOAL_OPTIONS, type LevelProgress, type Streak } from "@/lib/student-progress";
import { projectCompletion } from "@/lib/student-projection";
import type { StudentStats } from "@/lib/student-stats";
import { dayKey } from "@/lib/student-time";
import { cn } from "@/lib/utils";
import { DailyGoal } from "./daily-goal";

// Bloques de Perfil. Cada uno recibe la promesa de sus datos y, si falla, avisa solo él
// (mismo criterio que «Aprende»). Todo número sale de las mismas funciones de siempre:
// aquí solo se presenta. Un cero es un cero real; un dato que no llegó se escribe «—» o se avisa.
export { settle };
export type { Loaded };

/** Con menos intentos que esto el porcentaje engaña (1 de 1 = «100 %»): se atenúa y se avisa. */
export const FEW_ATTEMPTS = 5;

const eyebrow = "text-xs tracking-widest text-muted-foreground uppercase";
const sectionTitle = "font-display text-2xl font-semibold";
const focusRing = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";
const accent = (a: string) => ({ "--a": a }) as CSSProperties;
const GOLD = "var(--gold)";
const SAGE = "var(--dim-ctx)";
const minutesOf = (ms: number) => Math.round(ms / 60_000);

export function ProfileSkeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-3xl bg-muted motion-safe:animate-pulse", className)} />;
}

function Bar({ done, doing = 0, label, className }: { done: number; doing?: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cn("flex h-2 overflow-hidden rounded-full bg-border", className)}>
      <span className="learn-bar-done" style={{ width: `${done}%` }} />
      <span className="learn-bar-doing" style={{ width: `${doing}%` }} />
    </span>
  );
}

/** A. Mi perfil: nombre y una frase; lo administrativo vive abajo, en «Mi cuenta». */
export async function ProfileHeader({ name }: { name: string }) {
  const t = await getTranslations("StudentWorkspace");
  return (
    <header className="flex items-center gap-4">
      <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold">
        <User className="size-8" strokeWidth={1.5} />
      </span>
      <div className="min-w-0">
        <p className={eyebrow}>{t("pfEyebrow")}</p>
        <h1 className="mt-1 truncate font-display text-3xl font-semibold sm:text-4xl">{name}</h1>
        <p className="mt-0.5 text-muted-foreground">{t("pfTagline")}</p>
      </div>
    </header>
  );
}

function BigStat({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <div className="flex flex-col p-4">
      <dd className="font-display text-4xl leading-none font-semibold text-[var(--a)] tabular-nums">{value}</dd>
      <dt className="mt-2 text-sm text-foreground/90">{label}</dt>
      {hint && <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

/** B. Mi aprendizaje: el protagonista. Estudiadas y dominadas son estados distintos y se rotulan así. */
export async function LearningBlock({ stats, streak }: { stats: Promise<Loaded<StudentStats>>; streak: Promise<Loaded<Streak>> }) {
  const [t, s, st] = await Promise.all([getTranslations("StudentWorkspace"), stats, streak]);
  let body: React.ReactNode;
  if (!s.ok) body = <BlockErrorInline />;
  else if (s.data.wordsPracticed === 0) {
    body = (
      <div className="mt-4 rounded-2xl border border-dashed border-[color-mix(in_srgb,var(--a)_40%,var(--border))] p-4">
        <p className="font-medium">{t("pfLearnEmptyTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{t("pfLearnEmptyText")}</p>
        <Link href="/aprende" className={cn(buttonVariants({ variant: "outline" }), "mt-3 h-11", focusRing)}>
          {t("pfLearnEmptyCta")}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    );
  } else {
    const { wordsPracticed, wordsKnown, weekActiveMs } = s.data;
    const days = st.ok ? st.data.current : null;
    body = (
      <>
        <dl className="mt-4 grid grid-cols-2 divide-x divide-y divide-[color-mix(in_srgb,var(--a)_22%,var(--border))] overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--a)_22%,var(--border))] bg-card/50 [&>*:nth-child(-n+2)]:border-t-0 [&>*:nth-child(odd)]:border-l-0">
          <BigStat value={String(wordsPracticed)} label={t("pfStudied")} />
          <BigStat value={String(wordsKnown)} label={t("pfKnown")} />
          <BigStat value={t("minutes", { n: minutesOf(weekActiveMs) })} label={t("pfTime")} hint={t("pfTimeHint")} />
          <BigStat value={days === null ? "—" : t("pfStreakDays", { n: days })} label={t("pfStreak")} hint={days === 0 ? t("pfStreakNone") : days === null ? t("pfNoData") : undefined} />
        </dl>
        {wordsKnown === 0 && <p className="mt-3 text-sm text-muted-foreground">{t("pfKnownNone")}</p>}
        <p className="mt-3 text-xs text-muted-foreground">{t("pfDefs")}</p>
      </>
    );
  }
  return (
    <section aria-labelledby="pf-learn" style={accent(GOLD)} className="learn-panel profile-panel relative overflow-hidden rounded-3xl p-5">
      <span lang="zh-Hans" aria-hidden className="learn-watermark absolute -top-3 right-2 font-hanzi text-[9rem] leading-none">进</span>
      <div className="relative">
        <h2 id="pf-learn" className={sectionTitle}>{t("pfLearnTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("pfLearnHint")}</p>
        {body}
      </div>
    </section>
  );
}

async function BlockErrorInline() {
  const t = await getTranslations("StudentWorkspace");
  return <p role="alert" className="mt-4 text-sm text-muted-foreground">{t("pfBlockError")} <Link href="/estudiante/perfil" className="font-medium text-primary underline underline-offset-4">{t("pfRetry")}</Link></p>;
}

/** Gráfica de barras en HTML/CSS: sin dependencias, con resumen por voz y tabla de respaldo. */
async function ActivityChart({ activity }: { activity: Activity }) {
  const t = await getTranslations("StudentWorkspace");
  const format = await getFormatter();
  const n = activity.days.length;
  const max = Math.max(...activity.days.map((d) => d.ms), 10 * 60_000); // sin piso, un día de 1 min llenaría la gráfica
  const date = (day: string, opts: { weekday?: "long" | "narrow"; day?: "numeric"; month?: "long" }) => format.dateTime(new Date(`${day}T12:00:00Z`), { ...opts, timeZone: "UTC" });
  const label = t("pfChartLabel", { days: n, total: minutesOf(activity.totalMs), active: activity.activeDays });
  return (
    <div>
      <div role="img" aria-label={label} className={cn("flex h-32 items-end", n > 7 ? "gap-0.5" : "gap-2")}>
        {activity.days.map((d) => (
          <span key={d.day} className="flex h-full min-w-0 flex-1 items-end">
            <span
              className={cn("block w-full rounded-t-sm", d.ms === 0 ? "bg-border" : d.today ? "profile-bar-today" : "profile-bar")}
              style={{ height: d.ms === 0 ? "3px" : `${Math.max((d.ms / max) * 100, 5)}%` }}
            />
          </span>
        ))}
      </div>
      <div aria-hidden className={cn("mt-1.5 flex text-muted-foreground", n > 7 ? "gap-0.5 text-[10px]" : "gap-2 text-xs")}>
        {activity.days.map((d, i) => (
          <span key={d.day} className="min-w-0 flex-1 text-center whitespace-nowrap tabular-nums">
            {n > 7 ? (i % 7 === n % 7 || i === n - 1 ? date(d.day, { day: "numeric" }) : "") : date(d.day, { weekday: "narrow" })}
          </span>
        ))}
      </div>
      <div className="sr-only"><table>
        <caption>{label}</caption>
        <thead><tr><th scope="col">{t("pfChartDay")}</th><th scope="col">{t("pfChartMin")}</th></tr></thead>
        <tbody>
          {activity.days.map((d) => (
            <tr key={d.day}><th scope="row">{date(d.day, { weekday: "long", day: "numeric", month: "long" })}</th><td>{minutesOf(d.ms)}</td></tr>
          ))}
        </tbody>
      </table></div>
    </div>
  );
}

/** C. Mi ritmo: constancia del periodo elegido (7 o 30 días), racha actual y mejor. */
export async function RhythmBlock({ activity, streak, period }: { activity: Promise<Loaded<Activity>>; streak: Promise<Loaded<Streak>>; period: Period }) {
  const [t, act, st] = await Promise.all([getTranslations("StudentWorkspace"), activity, streak]);
  const pill = "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium transition-colors hover:bg-muted";
  let body: React.ReactNode;
  if (!act.ok) body = <BlockErrorInline />;
  else if (!act.data.hasData) body = <p className="mt-4 rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">{t("pfRhythmEmpty", { days: period })}</p>;
  else {
    const a = act.data;
    body = (
      <div className="mt-4 space-y-3">
        <ActivityChart activity={a} />
        <p className="text-sm text-foreground/90 tabular-nums">{t("pfRhythmTotal", { n: minutesOf(a.totalMs), days: period })}</p>
        <ul className="space-y-0.5 text-sm text-muted-foreground tabular-nums">
          <li>{t("pfRhythmActiveDays", { active: a.activeDays, days: period })}</li>
          <li>{t("pfRhythmAvg", { n: minutesOf(a.avgMs) })}</li>
          {st.ok && st.data.best > 0 && <li>{t("pfRhythmBest", { n: st.data.best })}</li>}
        </ul>
        {a.limited && <p className="text-xs text-muted-foreground">{t("pfRhythmShort")}</p>}
      </div>
    );
  }
  return (
    <section aria-labelledby="pf-rhythm" className="learn-panel profile-panel profile-ochre rounded-3xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="pf-rhythm" className={sectionTitle}>{t("pfRhythmTitle")}</h2>
          <p className="mt-1 text-sm font-medium">{t("pfActivityTitle")}</p>
        </div>
        <nav aria-label={t("pfPeriodLabel")} className="flex shrink-0 gap-1 rounded-full border border-border bg-card/60 p-1">
          {PERIODS.map((p) => (
            <Link key={p} href={p === 7 ? "/estudiante/perfil" : `/estudiante/perfil?ritmo=${p}`} scroll={false} aria-current={p === period ? "page" : undefined} className={cn(pill, focusRing, p === period && "bg-[var(--a)] text-background hover:bg-[var(--a)]")}>
              {t(p === 7 ? "pfPeriod7" : "pfPeriod30")}
            </Link>
          ))}
        </nav>
      </div>
      {body}
      <p className="mt-4 text-xs text-muted-foreground">{t("pfRhythmFoot")}</p>
    </section>
  );
}

/** D. Mi camino HSK: los niveles en los que va (3 como máximo) y la puerta al rastreador completo. */
export async function HskBlock({ levels, firstSeen }: { levels: Promise<Loaded<LevelProgress[]>>; firstSeen: Promise<Loaded<string[]>> }) {
  const [t, tl, lv, fs] = await Promise.all([getTranslations("StudentWorkspace"), getTranslations("Learn"), levels, firstSeen]);
  let body: React.ReactNode;
  if (!lv.ok) body = <BlockErrorInline />;
  else if (lv.data.length === 0) body = <p className="mt-4 text-sm text-muted-foreground">{t("pfHskEmpty")}</p>;
  else {
    const started = lv.data.filter((l) => l.mastered + l.inProgress > 0);
    // Los niveles con avance (los 3 más altos entre los empezados, en orden) o, si no hay, los 3 primeros.
    const shown = started.length ? started.slice(0, 3) : lv.data.slice(0, 3);
    const target = lv.data.find((l) => l.total > 0 && l.mastered + l.inProgress + l.dismissed < l.total);
    const remaining = target ? target.total - (target.mastered + target.inProgress + target.dismissed) : 0;
    const projection = fs.ok ? projectCompletion(fs.data, remaining, dayKey(new Date())) : null;
    const levelName = target ? (target.level === 7 ? t("levelBand") : t("levelName", { n: target.level })) : "";
    body = (
      <>
        {started.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{t("pfHskStart")}</p>}
        <ul className="mt-4 space-y-4">
          {shown.map((l) => {
            const studied = studiedOf({ total: l.total, mastered: l.mastered, inProgress: l.inProgress });
            return (
              <li key={l.level}>
                <Link href={`/aprende/hsk/${l.level}`} className={cn("-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-[color-mix(in_srgb,var(--a)_10%,transparent)]", focusRing)}>
                  <span className="w-16 shrink-0 font-display text-lg font-semibold whitespace-nowrap">{l.level === 7 ? t("levelBand") : t("levelName", { n: l.level })}</span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex items-baseline justify-between gap-2 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                      <span>{t("levelCount", { done: studied, total: l.total })}</span>
                      <span>{Math.round(percent(studied, l.total))} %</span>
                    </span>
                    <Bar done={percent(l.mastered, l.total)} doing={percent(l.inProgress, l.total)} label={tl("levelProgressLabel", { mastered: l.mastered, inProgress: l.inProgress, total: l.total })} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        {projection && (projection.status === "ok" || projection.status === "done") && (
          <p className="mt-4 text-sm text-muted-foreground">
            {projection.status === "done" ? t("projDone") : projection.weeksMax === null ? t("projAtLeast", { level: levelName, min: projection.weeksMin }) : t("projRange", { level: levelName, min: projection.weeksMin, max: projection.weeksMax })}
          </p>
        )}
        <Link href="/aprende/hsk/1" className={cn("mt-3 -ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-primary underline underline-offset-4 hover:bg-muted", focusRing)}>
          {t("pfHskCta")}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </>
    );
  }
  return (
    <section aria-labelledby="pf-hsk" style={accent(SAGE)} className="learn-panel profile-panel relative overflow-hidden rounded-3xl p-5">
      <span lang="zh-Hans" aria-hidden className="learn-watermark absolute -top-3 right-2 font-hanzi text-[8rem] leading-none">学</span>
      <div className="relative">
        <h2 id="pf-hsk" className={sectionTitle}>{t("pfHskTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("pfHskHint")}</p>
        {body}
      </div>
    </section>
  );
}

/** Habilidad con menos acierto, solo si ambas tienen muestra suficiente y la diferencia es clara (≥ 10 puntos). */
export function weakestSkill(accuracy: StudentStats["accuracy"]): "recognize" | "write" | null {
  const ok = accuracy.filter((a) => a.percent !== null && a.attempts >= FEW_ATTEMPTS);
  if (ok.length < 2) return null;
  const [lo, hi] = ok.toSorted((a, b) => (a.percent ?? 0) - (b.percent ?? 0));
  return (hi.percent ?? 0) - (lo.percent ?? 0) >= 10 ? lo.skill : null;
}

/** Acierto de una habilidad: el porcentaje es de intentos acertados y trae su muestra. */
export async function AccuracyRow({ a }: { a: StudentStats["accuracy"][number] }) {
  const t = await getTranslations("StudentWorkspace");
  const few = a.percent !== null && a.attempts < FEW_ATTEMPTS;
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm">{t(a.skill === "write" ? "accuracyWrite" : "accuracyRecognize")}</span>
        <span className={cn("font-display text-2xl font-semibold tabular-nums", few ? "text-muted-foreground" : "text-[var(--a)]")}>{a.percent === null ? "—" : `${a.percent} %`}</span>
      </div>
      <Bar done={a.percent ?? 0} label={a.percent === null ? t("accuracyNone") : `${t(a.skill === "write" ? "accuracyWrite" : "accuracyRecognize")}: ${a.percent} %`} className="h-1.5" />
      <p className={cn("text-xs", few ? "font-medium text-foreground/80" : "text-muted-foreground")}>
        {a.percent === null ? t("accuracyNone") : few ? t("accuracyFew", { n: a.attempts }) : t("accuracyOf", { n: a.attempts })}
      </p>
    </li>
  );
}

/** E. Sigue mejorando: diagnóstico constructivo. Resumen aquí; la lista completa, en su vista. */
export async function ImproveBlock({ stats }: { stats: Promise<Loaded<StudentStats>> }) {
  const [t, s] = await Promise.all([getTranslations("StudentWorkspace"), stats]);
  let body: React.ReactNode;
  if (!s.ok) body = <BlockErrorInline />;
  else if (s.data.wordsPracticed === 0) body = <p className="mt-4 text-sm text-muted-foreground">{t("pfImproveEmpty")}</p>;
  else {
    const { accuracy, hardCount, hard } = s.data;
    const weak = weakestSkill(accuracy);
    body = (
      <div className="mt-4 space-y-4">
        <div>
          <ul className="space-y-3">{accuracy.map((a) => <AccuracyRow key={a.skill} a={a} />)}</ul>
          <p className="mt-2 text-xs text-muted-foreground">{t("pfAccExplain")}</p>
        </div>
        {hardCount > 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--a)_30%,var(--border))] bg-card/50 p-3">
            <div className="min-w-0">
              <p className="font-medium">{t("pfHardCount", { n: hardCount })}</p>
              {weak && <p className="mt-0.5 text-sm text-muted-foreground">{t("pfRecWeakest", { skill: t(weak === "write" ? "pfSkillWrite" : "pfSkillRecognize") })}</p>}
            </div>
            <span lang="zh-Hans" aria-hidden className="flex shrink-0 gap-1 font-hanzi text-2xl text-foreground/80">{hard.slice(0, 3).map((h) => <span key={h.senseId}>{h.hanzi}</span>)}</span>
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-3 text-sm text-muted-foreground">{t("pfHardNone")}</p>
        )}
        <div className="flex flex-col gap-1">
          {hardCount > 0 && (
            <Link href="/estudiante?repaso=dificiles" className={cn("inline-flex h-12 items-center justify-between gap-2 rounded-xl bg-[var(--a)] px-5 text-base font-semibold text-background transition-opacity hover:opacity-90", focusRing)}>
              {t("pfPracticeHard")}
              <ArrowRight className="size-5" aria-hidden />
            </Link>
          )}
          <Link href="/estudiante/perfil/diagnostico" className={cn("-ml-2 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg px-2 text-sm font-medium underline underline-offset-4 hover:bg-muted", focusRing)}>
            {t("pfDiagnostic")}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    );
  }
  return (
    <section aria-labelledby="pf-improve" className="learn-panel profile-panel profile-copper relative overflow-hidden rounded-3xl p-5">
      <span lang="zh-Hans" aria-hidden className="learn-watermark absolute -top-3 right-2 font-hanzi text-[8rem] leading-none">练</span>
      <div className="relative">
        <h2 id="pf-improve" className={sectionTitle}>{t("pfImproveTitle")}</h2>
        <p className="mt-1 text-muted-foreground">{t("pfImproveHint")}</p>
        {body}
      </div>
    </section>
  );
}

/** F. Mi biblioteca vive en Aprende: aquí solo un enlace compacto con sus cuentas. */
export async function LibraryLink({ saved }: { saved: Promise<Loaded<{ words: number; sentences: number }>> }) {
  const [t, s] = await Promise.all([getTranslations("StudentWorkspace"), saved]);
  const empty = s.ok && s.data.words === 0 && s.data.sentences === 0;
  return (
    <Link href="/aprende#learn-library" className={cn("flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-gold/60", focusRing)}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold"><Heart className="size-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{t("pfLibraryTitle")}</span>
        {s.ok && <span className="block text-sm text-muted-foreground">{empty ? t("pfLibraryEmpty") : t("pfLibraryText", s.data)}</span>}
      </span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

/** El Laboratorio, donde no hay menú lateral que lo lleve (student-shell-client.tsx). */
export async function LabLink() {
  const t = await getTranslations("Lab");
  return (
    <Link href="/lab" className={cn("flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-3 transition-colors hover:border-gold/60 lg:hidden", focusRing)}>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-gold/15 text-gold"><FlaskConical className="size-5" /></span>
      <span className="min-w-0 flex-1 font-medium">{t("title")}</span>
      <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

/** G. Mi cuenta: neutra, separada de los indicadores. Mantiene exportar, meta diaria y cerrar sesión. */
export async function AccountBlock({ streak }: { streak: Promise<Loaded<Streak>> }) {
  const [t, tc, locale, st] = await Promise.all([getTranslations("StudentWorkspace"), getTranslations("Common"), getLocale(), streak]);
  const exportHref = `${locale === routing.defaultLocale ? "" : `/${locale}`}/estudiante/exportar`;
  return (
    <section aria-labelledby="pf-account" className="space-y-3">
      <h2 id="pf-account" className={sectionTitle}>{t("pfAccountTitle")}</h2>
      <div className="divide-y divide-border rounded-2xl border border-border bg-card">
        {st.ok && <div className="px-4 py-3"><DailyGoal todayMs={st.data.todayMs} goalMinutes={st.data.goalMinutes ?? DEFAULT_GOAL_MINUTES} options={GOAL_OPTIONS} bare /></div>}
        <a href={exportHref} download className={cn("flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted", focusRing)}>
          <Download className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{t("pfExport")}</span>
            <span className="block text-sm text-muted-foreground">{t("pfExportHint")}</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        </a>
        <form action={signOut}>
          <button type="submit" className={cn("flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", focusRing)}>
            <LogOut className="size-5 shrink-0" aria-hidden />
            {tc("signOut")}
          </button>
        </form>
      </div>
    </section>
  );
}
