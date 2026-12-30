"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { setStartLevel, startClass } from "@/actions/class-today";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import type { HomeClass, HomePlan } from "@/lib/class-data";
import { blockMinutes, isClassMinutes, type ClassMinutes, type StartLevel } from "@/lib/class-plan";
import { noteHomeChange } from "@/lib/home-freshness";
import { AGAIN_NOTE, leaveNote, noteOutdated, reloadIfOutdated, START_NOTE, takeNote } from "@/lib/new-version";
import { cn } from "@/lib/utils";

// La tarjeta principal de Inicio: «Tu clase de hoy» por empezar, a medias o terminada, y la pregunta del nivel
// la primera vez. Solo empieza o retoma: la clase vive en /estudiante/clase. El plan lo decide el servidor
// (class-plan.ts), y su explicación llega en español, como los ejercicios.

const eyebrow = "text-xs tracking-widest text-muted-foreground uppercase";
const heading = "font-display text-2xl font-semibold text-gold";
const main = "h-12 w-full justify-between bg-seal px-5 text-base text-[oklch(0.991_0.01_87)] hover:bg-seal/90";
const link = "inline-flex min-h-11 items-center rounded-md text-sm font-medium underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";
// Mientras llega la foto nueva de Inicio (HomeRefresher), lo que puede haber cambiado se atenúa y late.
const recalc = "transition-opacity group-data-[recalc=true]/home:opacity-40 group-data-[recalc=true]/home:motion-safe:animate-pulse";

const LEVELS: { level: StartLevel; sample: string }[] = [
  { level: 1, sample: "你好" },
  { level: 2, sample: "介绍" },
  { level: 3, sample: "比赛" },
];

type Props = { today: HomeClass; dueCards: number; dueWrite: number; isNew: boolean };

export function TodayClass({ today, dueCards, dueWrite, isNew }: Props) {
  const t = useTranslations("StudentWorkspace");
  const [again, setAgain] = useState(false);
  const [changing, setChanging] = useState(false);
  // Next guarda Inicio al salir y lo vuelve a mostrar con su estado: al volver de la prueba toca ver la clase.
  useEffect(() => () => setChanging(false), []);
  // «Hacer otra clase» desde el cierre: se llega aquí con la siguiente ya a la vista.
  useEffect(() => queueMicrotask(() => takeNote(AGAIN_NOTE) && setAgain(true)), []);
  if (today.state === "start" && changing) return <PickLevel current={today.startLevel} isNew={false} onDone={() => setChanging(false)} />;
  return (
    <>
      <p className={eyebrow}>{t("classEyebrow")}</p>
      {today.state === "level" ? <PickLevel isNew={isNew} /> : today.state === "open" ? <Resume today={today} /> : today.done && !again ? <Done done={today.done} onAgain={() => setAgain(true)} /> : <Start today={today} onChangeLevel={() => setChanging(true)} />}
      {today.state !== "open" && dueCards + dueWrite > 0 && (
        <div className="flex flex-wrap gap-x-5">
          {dueCards > 0 && <Link href="/estudiante?repaso=1&ejercicio=tarjeta" className={link}>{t("classOnlyCards", { n: dueCards })}</Link>}
          {dueWrite > 0 && <Link href="/estudiante?repaso=1&ejercicio=escribir" className={link}>{t("classOnlyWrite", { n: dueWrite })}</Link>}
        </div>
      )}
    </>
  );
}

function PickLevel({ current, isNew, onDone }: { current?: StartLevel; isNew: boolean; onDone?: () => void }) {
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
      <h2 id="today-title" className={cn("mt-2", heading)}>{t("classLevelTitle")}</h2>
      <p className="mt-1 text-muted-foreground">{t("classLevelText")}</p>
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
    </>
  );
}

function Start({ today, onChangeLevel }: { today: Extract<HomeClass, { state: "start" }>; onChangeLevel: () => void }) {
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
        <h2 id="today-title" className={cn("mt-2", heading)}>{t("reviewUpToDate")}</h2>
        <p className="mt-1 text-muted-foreground">{t("classNothing")}</p>
        <Link href="/estudiante" className={cn(buttonVariants({ size: "lg", variant: "outline" }), "mt-4 h-12 w-full text-base")}>{t("homeCaughtUpCta")}</Link>
      </>
    );
  }
  const shown = plan.words.slice(0, 5);
  return (
    <>
      <Top title={today.done ? t("classAgainTitle") : t("classTitle")} before={t("classAbout")} n={plan.total} after={t("classMin")} />
      <div className={recalc}>
        <p lang="es" className="mt-2">{plan.note}</p>
        {shown.length > 0 && (
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            {shown.map((h) => <span key={h} lang="zh-Hans" className="font-hanzi text-3xl text-foreground/80">{h}</span>)}
            {plan.words.length > shown.length && <span className="text-sm text-muted-foreground">{t("classMoreWords", { n: plan.words.length - shown.length })}</span>}
          </p>
        )}
      </div>
      <fieldset className="mt-4">
        <legend className="mb-1.5 text-sm text-muted-foreground">{t("classHowLong")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {today.plans.map((p) => (
            <label key={p.minutes} className={cn("flex min-h-12 cursor-pointer items-center justify-center rounded-xl border-2 font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring", p.minutes === minutes ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted")}>
              <input type="radio" name="minutos" className="sr-only" checked={p.minutes === minutes} disabled={starting} onChange={() => setMinutes(p.minutes)} />
              {t("minutes", { n: p.minutes })}
            </label>
          ))}
        </div>
      </fieldset>
      <Button size="lg" disabled={starting} onClick={() => void start()} className={cn("mt-4", main)}>
        {starting ? t("classPreparing") : t("classStart")}
        <ArrowRight className="size-5" aria-hidden />
      </Button>
      {failed && <p role="alert" className="mt-2 text-sm text-destructive">{t("classStartFailed")}</p>}
      <Blocks plan={plan}>
        <button type="button" onClick={onChangeLevel} className={cn(link, "text-muted-foreground")}>{t("classLevelChange", { n: today.startLevel })}</button>
      </Blocks>
    </>
  );
}

function Resume({ today }: { today: Extract<HomeClass, { state: "open" }> }) {
  const t = useTranslations("StudentWorkspace");
  const { plan, block, left } = today;
  const count = plan.blocks.length;
  return (
    <>
      <Top title={t("classTitle")} n={left} after={t("classLeft")} />
      <div className={recalc}>
        {block === 0 ? <p lang="es" className="mt-2">{plan.note}</p> : <p className="mt-2">{t.rich("classGoing", { block: t(`classBlock.${plan.blocks[block].kind}`), b: (x) => <b className="font-semibold">{x}</b> })}</p>}
        <div role="progressbar" aria-label={t("classProgress")} aria-valuemin={0} aria-valuemax={count} aria-valuenow={block} className="mt-3.5 flex gap-1">
          {plan.blocks.map((_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", i < block ? "bg-primary" : "bg-border")} />)}
        </div>
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">{t("classBlocksDone", { done: block, n: count })}</p>
      </div>
      <Link href={today.lab ? "/lab/clase" : "/estudiante/clase"} className={cn(buttonVariants({ size: "lg" }), "mt-4", main)}>
        {t("classResume")}
        <ArrowRight className="size-5" aria-hidden />
      </Link>
      <Blocks plan={plan} done={block} />
    </>
  );
}

function Done({ done, onAgain }: { done: NonNullable<Extract<HomeClass, { state: "start" }>["done"]>; onAgain: () => void }) {
  const t = useTranslations("StudentWorkspace");
  return (
    <>
      <h2 id="today-title" className={cn("mt-2", heading)}>{t("classDoneTitle")}</h2>
      <div className={recalc}>
        <p className="mt-2 tabular-nums">{done.total > 0 ? t("classDoneScore", { hits: done.hits, total: done.total, n: done.minutes }) : t("classDoneMinutes", { n: done.minutes })}</p>
        {done.words.length > 0 && (
          <>
            <p className="mt-3.5 text-sm text-muted-foreground">{t("classLearned")}</p>
            <p lang="zh-Hans" className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 font-hanzi text-3xl text-foreground/80">{done.words.map((h) => <span key={h}>{h}</span>)}</p>
          </>
        )}
        <p className="mt-3 text-sm text-muted-foreground">{done.reviewed > 0 ? t("classReviewed", { n: done.reviewed, due: done.dueTomorrow, split: done.dueTomorrow === 0 ? "none" : done.split ? "yes" : "no" }) : t("classTomorrow", { n: done.dueTomorrow })}</p>
      </div>
      <Button size="lg" variant="outline" onClick={onAgain} className="mt-4 h-12 w-full text-base">{t("classAgain")}</Button>
    </>
  );
}

/** Título y, a la derecha, los minutos. */
function Top({ title, before, n, after }: { title: string; before?: string; n: number; after: string }) {
  return (
    <div className="mt-2 flex items-start justify-between gap-4">
      <h2 id="today-title" className={heading}>{title}</h2>
      <p className={cn("shrink-0 text-right leading-none", recalc)}>
        {before && <span className="mb-1 block text-sm text-muted-foreground">{before}</span>}
        <span className="block font-display text-4xl font-semibold text-gold tabular-nums">{n}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{after}</span>
      </p>
    </div>
  );
}

/** Los bloques en orden, plegados. `done`: cuántos van hechos. */
function Blocks({ plan, done = 0, children }: { plan: HomePlan; done?: number; children?: React.ReactNode }) {
  const t = useTranslations("StudentWorkspace");
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn("mt-1.5", link)}>{open ? t("classHideBlocks") : t("classShowBlocks", { n: plan.blocks.length })}</button>
      {open && (
        <ol className="flex flex-col">
          {plan.blocks.map((b, i) => (
            <li key={i} aria-current={done > 0 && i === done ? "step" : undefined} className="flex items-center gap-3 border-b border-border py-2.5 last:border-b-0">
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular-nums", i < done ? "bg-rating-3 text-black" : "border border-border text-muted-foreground")}>
                {i < done ? <Check className="size-3.5" aria-label={t("classBlockDone")} /> : i + 1}
              </span>
              <span className={cn("min-w-0 flex-1", i < done && "text-muted-foreground", done > 0 && i === done && "font-semibold")}>{t(`classBlock.${b.kind}`)}</span>
              <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{t(b.kind === "frase" || b.kind === "frases" ? "classSentences" : b.kind === "gramatica" ? "classExercises" : b.kind === "fallos" ? "classUpToWords" : "classWords", { n: b.size })} · {t("minutes", { n: blockMinutes(b) })}</span>
            </li>
          ))}
        </ol>
      )}
      {open && children}
    </div>
  );
}
