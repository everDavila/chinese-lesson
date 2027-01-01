"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { setStartLevel, startClass } from "@/actions/class-today";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import type { HomeClass, HomePlan } from "@/lib/class-data";
import { blockMinutes, isClassMinutes, type ClassMinutes, type StartLevel } from "@/lib/class-plan";
import { noteHomeChange } from "@/lib/home-freshness";
import { AGAIN_NOTE, leaveNote, noteOutdated, reloadIfOutdated, START_NOTE, takeNote } from "@/lib/new-version";
import { cn } from "@/lib/utils";
import { ClassLength, ClassProgress, ClassSheet, InkCell, type SheetBlock } from "./class-sheet";
import { StudentGreeting } from "./student-greeting";

// La portada de Inicio: la clase de hoy por empezar, a medias o terminada, y la pregunta del nivel la primera vez.
// Es la misma hoja que se ve entre ejercicios (class-sheet.tsx). Solo empieza o retoma: la clase vive en
// /estudiante/clase. El plan lo decide el servidor (class-plan.ts).

const link = "inline-flex min-h-11 items-center rounded-md text-sm font-medium underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";
// Mientras llega la foto nueva de Inicio (HomeRefresher), lo que puede haber cambiado se atenúa y late.
const recalc = "transition-opacity group-data-[recalc=true]/home:opacity-40 group-data-[recalc=true]/home:motion-safe:animate-pulse";

const LEVELS: { level: StartLevel; sample: string }[] = [
  { level: 1, sample: "你好" },
  { level: 2, sample: "介绍" },
  { level: 3, sample: "比赛" },
];

type Student = { name: string; userId: string };
type Props = Student & { today: HomeClass; dueCards: number; dueWrite: number; isNew: boolean };

export function TodayClass({ today, dueCards, dueWrite, isNew, name, userId }: Props) {
  const [again, setAgain] = useState(false);
  const [changing, setChanging] = useState(false);
  // Next guarda Inicio al salir y lo vuelve a mostrar con su estado: al volver de la prueba toca ver la clase.
  useEffect(() => () => setChanging(false), []);
  // «Hacer otra clase» desde el cierre: se llega aquí con la siguiente ya a la vista.
  useEffect(() => queueMicrotask(() => takeNote(AGAIN_NOTE) && setAgain(true)), []);
  const student = { name, userId };
  const only = <OnlyReview dueCards={dueCards} dueWrite={dueWrite} />;
  if (today.state === "open") return <Resume today={today} student={student} />;
  if (today.state === "level") return <PickLevel isNew={isNew} student={student} foot={only} />;
  if (changing) return <PickLevel current={today.startLevel} isNew={false} onDone={() => setChanging(false)} student={student} />;
  if (today.done && !again) return <Done done={today.done} onAgain={() => setAgain(true)} student={student} foot={only} />;
  return <Start today={today} onChangeLevel={() => setChanging(true)} student={student} foot={only} />;
}

/** El saludo en grande y, debajo, lo que toca; Xiaomo se apoya en la hoja. */
export function HomeHead({ student, title, note, expression }: { student: Student; title: string; note?: string; expression?: "neutral" | "encouraging" }) {
  const t = useTranslations("StudentWorkspace");
  return (
    <header className="cla-head">
      <div>
        <h1 className="cla-big" data-long={student.name.length > 14 || undefined}>{t("greeting", { name: student.name })}</h1>
        <h2 id="today-title" className={cn("cla-what", recalc)}>{title}</h2>
        {note && <p className={cn("cla-over", recalc)}>{note}</p>}
      </div>
      <StudentGreeting userId={student.userId} expression={expression} className="cla-xm" />
    </header>
  );
}

function OnlyReview({ dueCards, dueWrite }: { dueCards: number; dueWrite: number }) {
  const t = useTranslations("StudentWorkspace");
  return (
    <>
      {dueCards > 0 && <Link href="/estudiante?repaso=1&ejercicio=tarjeta">{t("classOnlyCards", { n: dueCards })}</Link>}
      {dueWrite > 0 && <Link href="/estudiante?repaso=1&ejercicio=escribir">{t("classOnlyWrite", { n: dueWrite })}</Link>}
    </>
  );
}

function PickLevel({ current, isNew, onDone, student, foot }: { current?: StartLevel; isNew: boolean; onDone?: () => void; student: Student; foot?: React.ReactNode }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const [picked, setPicked] = useState<StartLevel | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const pick = async (level: StartLevel) => {
    setPicked(level);
    setFailed(false);
    const ok = await setStartLevel(level).catch((e) => (noteOutdated(e), false));
    if (ok) {
      return startTransition(() => {
        router.refresh();
        onDone?.();
      });
    }
    if (reloadIfOutdated()) return;
    setPicked(null);
    setFailed(true);
  };
  return (
    <>
      <HomeHead student={student} title={t("classLevelTitle")} />
      <div className="cla-box p-4">
      <p className="text-muted-foreground">{t("classLevelText")}</p>
      <ul className={cn("mt-4 flex flex-col gap-2", recalc)} aria-busy={picked !== null || refreshing || undefined}>
        {LEVELS.map(({ level, sample }) => (
          <li key={level}>
            <button type="button" disabled={picked !== null} aria-pressed={level === (picked ?? current)} onClick={() => void pick(level)} className={cn("flex min-h-15 w-full items-center gap-4 rounded-xl border-2 bg-card px-4 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring", level === (picked ?? current) ? "border-primary" : "border-border", picked !== null && picked !== level && "opacity-50")}>
              <span lang="zh-Hans" aria-hidden className="w-13 shrink-0 font-hanzi text-2xl">{sample}</span>
              <span className="min-w-0">
                <span className="block font-medium">{t("levelName", { n: level })}</span>
                <span className="block text-sm text-muted-foreground">{t(`classLevel${level}`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Link href="/estudiante/prueba-de-nivel" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "mt-3 h-auto min-h-12 w-full flex-col gap-0 py-2.5 text-base whitespace-normal")}>
        {t("classLevelTest")}
        <span className="text-sm font-normal text-muted-foreground">{t("classLevelTestHint")}</span>
      </Link>
      <p aria-live="polite" className={cn("mt-2 text-sm", failed ? "text-destructive" : "text-muted-foreground")}>{failed ? t("classLevelFailed") : picked !== null ? t("classPreparing") : null}</p>
      {current && <button type="button" disabled={picked !== null} onClick={onDone} className={link}>{t("classLevelKeep", { n: current })}</button>}
      {isNew && <Link href="/aprende" className={link}>{t("classPickTheme")}</Link>}
      </div>
      <div className="cla-foot">{foot}</div>
    </>
  );
}

function Start({ today, onChangeLevel, student, foot }: { today: Extract<HomeClass, { state: "start" }>; onChangeLevel: () => void; student: Student; foot: React.ReactNode }) {
  const t = useTranslations("StudentWorkspace");
  const router = useRouter();
  const [minutes, setMinutes] = useState<ClassMinutes>(today.minutes);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  // Next guarda Inicio al salir y lo vuelve a mostrar con su estado: el botón no puede quedarse «Preparando».
  useEffect(() => () => setStarting(false), []);
  const start = async (length = minutes) => {
    setStarting(true);
    setFailed(false);
    const cls = await startClass(length).catch((e) => (noteOutdated(e), null));
    if (!cls) {
      // Salió una versión nueva con Inicio abierto: se recarga y la clase empieza sola.
      if (reloadIfOutdated(() => leaveNote(START_NOTE, length))) return;
      setStarting(false);
      setFailed(true);
      return;
    }
    noteHomeChange();
    router.push("/estudiante/clase");
  };
  const pending = useRef(start);
  useEffect(() => {
    pending.current = start;
  });
  useEffect(() => {
    queueMicrotask(() => {
      const length = takeNote(START_NOTE);
      if (!isClassMinutes(length)) return;
      setMinutes(length);
      void pending.current(length);
    });
  }, []);
  const plan = today.plans.find((p) => p.minutes === minutes) ?? today.plans[0];
  if (!plan?.blocks.length) {
    return (
      <>
        <HomeHead student={student} title={t("reviewUpToDate")} />
        <div className="cla-box cla-do">
          <p>{t("classNothing")}</p>
          <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "cla-go")}>{t("homeCaughtUpCta")}</Link>
        </div>
        <div className="cla-foot">{foot}</div>
      </>
    );
  }
  return (
    <>
      <HomeHead student={student} title={today.done ? t("classAgainTitle") : t("classTitle")} expression="encouraging" />
      <div className="cla-box">
        <div className="cla-do">
          <ClassLength legend={t("classHowLong")} value={minutes} options={today.plans.map((p) => p.minutes)} disabled={starting} label={(n) => t("minutes", { n })} onChange={setMinutes} />
          <Button size="lg" disabled={starting} onClick={() => void start()} className="cla-go">{starting ? t("classPreparing") : t("classStart")}</Button>
          {failed && <p role="alert" className="text-destructive">{t("classStartFailed")}</p>}
        </div>
        <Sheet plan={plan} />
      </div>
      <div className="cla-foot">
        {foot}
        <button type="button" onClick={onChangeLevel}>{t("classLevelChange", { n: today.startLevel })}</button>
      </div>
    </>
  );
}

function Resume({ today, student }: { today: Extract<HomeClass, { state: "open" }>; student: Student }) {
  const t = useTranslations("StudentWorkspace");
  const { plan, block, left } = today;
  return (
    <>
      <HomeHead student={student} title={t("classTitle")} note={t("classGoing", { block: t(`classBlock.${plan.blocks[block].kind}`) })} expression="encouraging" />
      <div className="cla-box">
        <ClassProgress label={t("classProgress")} done={block} count={plan.blocks.length} />
        <div className="cla-do">
          <Link href={today.lab ? "/lab/clase" : "/estudiante/clase"} className={cn(buttonVariants({ size: "lg" }), "cla-go")}>{t("classResume", { n: left })}</Link>
        </div>
        <Sheet plan={plan} done={block} />
      </div>
    </>
  );
}

function Done({ done, onAgain, student, foot }: { done: NonNullable<Extract<HomeClass, { state: "start" }>["done"]>; onAgain: () => void; student: Student; foot: React.ReactNode }) {
  const t = useTranslations("StudentWorkspace");
  const score = done.total > 0 ? t("classDoneScore", { hits: done.hits, total: done.total, n: done.minutes }) : t("classDoneMinutes", { n: done.minutes });
  return (
    <>
      <HomeHead student={student} title={t("classDoneTitle")} />
      <div className="cla-box">
        <div className={recalc}>
          <div className="cla-met">
            {done.words.length > 0 && (
              <ul className="cla-words" data-many={[...done.words.join("")].length > 4 || undefined}>
                {done.words.map((h) => <li key={h} aria-label={h}>{[...h].map((c, i) => <InkCell key={i}>{c}</InkCell>)}</li>)}
              </ul>
            )}
            <div>
              {done.words.length > 0 && <h2>{t("classLearned", { n: done.words.length })}</h2>}
              <p>{score}</p>
            </div>
          </div>
          <div className="cla-met"><p className="m-0!">{done.reviewed > 0 ? t("classReviewed", { n: done.reviewed, due: done.dueTomorrow, split: done.dueTomorrow === 0 ? "none" : done.split ? "yes" : "no" }) : t("classTomorrow", { n: done.dueTomorrow })}</p></div>
        </div>
        <div className="cla-do"><Button size="lg" variant="outline" onClick={onAgain} className="cla-go">{t("classAgain")}</Button></div>
      </div>
      <div className="cla-foot">{foot}</div>
    </>
  );
}

/** Todas las partes de la clase, con sus palabras y sus minutos. `done`: cuántas van hechas. */
function Sheet({ plan, done }: { plan: HomePlan; done?: number }) {
  const t = useTranslations("StudentWorkspace");
  const blocks: SheetBlock[] = plan.blocks.map((b) => ({
    kind: b.kind,
    name: t(`classBlock.${b.kind}`),
    amount: `${t(b.kind === "frase" || b.kind === "frases" ? "classSentences" : b.kind === "gramatica" ? "classExercises" : b.kind === "fallos" ? "classUpToWords" : "classWords", { n: b.size })} · ${t("minutes", { n: blockMinutes(b) })}`,
  }));
  return <div className={recalc}><ClassSheet blocks={blocks} done={done} doneLabel={t("classBlockDone")} /></div>;
}
