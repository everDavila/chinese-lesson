import { BarChart3, BookOpen, CalendarCheck, Clock3, FolderOpen, PencilLine, Pin, Play } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { startSessionAction } from "@/actions/class";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { TeacherPin } from "@/lib/content";
import { cn } from "@/lib/utils";
import { ManageShell } from "./shell";
import { PinButton } from "./pin-button";

type Lesson = { id: string; title: string; collectionId: string; collectionTitle: string; items: number; classes: number; updatedAt: string };

export async function TeacherDashboard({ isAdmin, name, lessons, pins }: { isAdmin: boolean; name?: string; lessons: Lesson[]; pins: TeacherPin[] }) {
  const t = await getTranslations("TeacherHome");
  const locale = await getLocale();
  const pinnedIds = new Set(pins.map((pin) => `${pin.kind}:${pin.id}`));
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  // Cifras de lo que ya carga la página: nada de consultas nuevas.
  const taught = lessons.filter((l) => l.classes > 0).length;
  const percent = lessons.length ? Math.round((taught / lessons.length) * 100) : 0;
  const last = lessons[0];

  return (
    <ManageShell isAdmin={isAdmin} crumbs={[]} title={null} wide>
      <header>
        <h1 className="border-l-4 border-seal pl-4 font-display text-4xl font-semibold">{t("homeTitle")}</h1>
        <p className="mt-1 pl-5 text-muted-foreground">{name ? t("greeting", { name }) : t("homeSubtitle")}</p>
      </header>

      {last && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="progress-title" className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <span className="text-gold [&_svg]:size-5" aria-hidden><BarChart3 /></span>
              <div><h2 id="progress-title" className="font-display text-xl font-semibold">{t("progressTitle")}</h2><p className="text-xs text-muted-foreground">{t("progressHint")}</p></div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-6">
              <ProgressRing percent={percent} label={t("progressAria", { percent })} />
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2"><BookOpen className="size-4 text-gold" aria-hidden />{t("statLessons", { count: lessons.length })}</li>
                <li className="flex items-center gap-2"><FolderOpen className="size-4 text-gold" aria-hidden />{t("statCollections", { count: new Set(lessons.map((l) => l.collectionId)).size })}</li>
                <li className="flex items-center gap-2"><CalendarCheck className="size-4 text-gold" aria-hidden />{t("statClasses", { count: lessons.reduce((n, l) => n + l.classes, 0) })}</li>
              </ul>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{t("progressOf", { done: taught, total: lessons.length })}</p>
          </section>

          <section aria-labelledby="resume-title" className="flex flex-col rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-3">
              <span className="text-gold [&_svg]:size-5" aria-hidden><Play /></span>
              <div><h2 id="resume-title" className="font-display text-xl font-semibold">{t("continue")}</h2><p className="text-xs text-muted-foreground">{t("resumeHint")}</p></div>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-gold"><span className="font-display text-xl font-semibold">{last.title.slice(0, 1)}</span></div>
              <div className="min-w-0"><h3 className="truncate font-display text-lg font-semibold">{last.title}</h3><p className="text-sm text-muted-foreground">{t("lessonMeta", { words: last.items, collection: last.collectionTitle })}</p></div>
            </div>
            <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
              <Link href={`/collections/${last.collectionId}/${last.id}`} className={cn(buttonVariants({ variant: "seal" }), "w-full")}><PencilLine aria-hidden /> {t("resume")}</Link>
              <form action={startSessionAction.bind(null, last.id)}><Button variant="outline" className="w-full" type="submit" disabled={!last.items}><Play aria-hidden /> {t("present")}</Button></form>
            </div>
          </section>
        </div>
      )}

      <section className="space-y-4" aria-labelledby="pinned-title">
        <SectionTitle icon={<Pin />} id="pinned-title" title={t("quickAccess")} hint={t("quickAccessHint")} />
        {pins.length ? <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{pins.map((pin) => <PinnedCard key={`${pin.kind}:${pin.id}`} pin={pin} />)}</ul> : (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
            <p>{t("noPins")}</p>
            <Link href="/lessons" className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>{t("browseLessons")}</Link>
          </div>
        )}
      </section>

      <section className="space-y-4" aria-labelledby="recent-title">
        <SectionTitle icon={<Clock3 />} id="recent-title" title={t("recentLessons")} hint={t("recentLessonsHint")} />
        {lessons.length ? <ul className="overflow-hidden rounded-xl border border-border bg-card">{lessons.slice(0, 6).map((lesson) => (
          <li key={lesson.id} className="flex flex-wrap items-center gap-3 border-b border-border p-3 last:border-b-0 hover:bg-accent/40">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-gold"><span className="font-display text-xl font-semibold">{lesson.title.slice(0, 1)}</span></div>
            <div className="min-w-48 flex-1"><h3 className="font-display text-lg font-semibold">{lesson.title}</h3><p className="text-sm text-muted-foreground">{t("recentMeta", { words: lesson.items, collection: lesson.collectionTitle, date: date.format(new Date(lesson.updatedAt)) })}</p></div>
            <PinButton kind="lesson" id={lesson.id} pinned={pinnedIds.has(`lesson:${lesson.id}`)} />
            <form action={startSessionAction.bind(null, lesson.id)}><Button type="submit" variant="outline" disabled={!lesson.items}><Play aria-hidden /> {t("present")}</Button></form>
            <Link href={`/collections/${lesson.collectionId}/${lesson.id}`} className={buttonVariants({ variant: "outline" })}><PencilLine aria-hidden /> {t("edit")}</Link>
          </li>
        ))}</ul> : <p className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">{t("noLessons")}</p>}
      </section>
    </ManageShell>
  );
}

function SectionTitle({ icon, id, title, hint }: { icon: React.ReactNode; id: string; title: string; hint: string }) {
  return <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3"><div className="flex items-center gap-3"><span className="text-gold [&_svg]:size-5" aria-hidden>{icon}</span><div><h2 id={id} className="font-display text-xl font-semibold">{title}</h2><p className="text-xs text-muted-foreground">{hint}</p></div></div><Link href="/lessons" className="text-sm text-gold hover:underline">→</Link></div>;
}

async function PinnedCard({ pin }: { pin: TeacherPin }) {
  const t = await getTranslations("TeacherHome");
  const lesson = pin.kind === "lesson";
  return (
    <li className="flex min-h-44 flex-col rounded-xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <div className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted text-gold">{lesson ? <span className="font-display text-xl font-semibold">{pin.title.slice(0, 1)}</span> : <FolderOpen aria-hidden />}</div>
        <div className="min-w-0 flex-1"><p className="text-xs text-gold">{lesson ? t("lesson") : t("collection")}</p><h3 className="truncate font-display text-lg font-semibold">{pin.title}</h3><p className="text-sm text-muted-foreground">{lesson ? t("lessonMeta", { words: pin.items, collection: pin.collectionTitle }) : t("collectionMeta", { lessons: pin.lessons, words: pin.words })}</p></div>
        <PinButton kind={pin.kind} id={pin.id} pinned />
      </div>
      <div className={cn("mt-auto grid gap-2 pt-4", lesson && "grid-cols-2")}>
        {lesson ? <><form action={startSessionAction.bind(null, pin.id)}><Button variant="seal" className="w-full" type="submit" disabled={!pin.items}><Play aria-hidden /> {t("present")}</Button></form><Link href={`/collections/${pin.collectionId}/${pin.id}`} className={cn(buttonVariants({ variant: "outline" }), "w-full")}><PencilLine aria-hidden /> {t("edit")}</Link></> : <Link href={`/collections/${pin.id}`} className={cn(buttonVariants(), "w-full")}><FolderOpen aria-hidden /> {t("openCollection")}</Link>}
      </div>
    </li>
  );
}

// Anillo de avance en SVG: sin librería de gráficos para un solo número.
function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-28 shrink-0 text-seal dark:text-gold" role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-foreground/15" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - percent / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-display text-2xl font-semibold text-foreground" aria-hidden>{percent}<span className="text-sm">%</span></span>
    </div>
  );
}
