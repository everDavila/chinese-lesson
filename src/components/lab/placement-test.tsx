"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Volume2 } from "lucide-react";
import { setStartLevel } from "@/actions/class-today";
import { AnswerOption } from "@/components/student/practice/answer-option";
import { ResultsLayout } from "@/components/student/practice/practice-results";
import { AnswerList, PracticeActionBar, PracticeFrame } from "@/components/student/practice/practice-shell";
import { ReportButton } from "@/components/student/practice/report-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link, useRouter as useLocaleRouter } from "@/i18n/navigation";
import { noteHomeChange } from "@/lib/home-freshness";
import {
  nextStep, ROUND_SIZE, summarize, verdictText,
  type PlacementAnswer, type PlacementBank, type PlacementLevel, type PlacementQuestion, type PlacementSummary, type Tally,
} from "@/lib/placement";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";

// «Prueba de nivel» (BRIEF-PRUEBA-DE-NIVEL.md): en /estudiante/prueba-de-nivel, a la que se llega desde «¿Por
// dónde empezamos?» y que al aceptar vuelve a Inicio con la clase armada, y en /lab (`lab`). El banco llega armado del
// servidor; aquí se recorre la escalera con nextStep y, al final, se ofrece guardar el nivel de partida de
// «Clase de hoy» (student_settings.start_level). No se guarda ninguna respuesta ni se marca ninguna palabra.

type Phase = { kind: "intro" } | { kind: "test" } | { kind: "result"; summary: PlacementSummary | null };

const PEG_HEIGHTS = ["30%", "44%", "58%", "72%", "86%", "100%"];

/** El peldaño (1–6) de una ronda: HSK 1 ronda 1 es el 1, HSK 3 ronda 2 es el 6. */
const pegOf = (level: PlacementLevel, round: 1 | 2) => (level - 1) * 2 + round;

function Ladder({ reached, big = false }: { reached: number; big?: boolean }) {
  return (
    <div
      role="img"
      aria-label={reached ? `Peldaño ${reached} de 6` : "Seis peldaños, de HSK 1 a HSK 3"}
      className={cn("flex items-end gap-1.5", big ? "h-24 px-1.5" : "h-7")}
    >
      {PEG_HEIGHTS.map((h, i) => (
        <div key={h} className={cn("flex-1 rounded-t-md", i < reached ? "bg-primary" : "bg-muted")} style={{ height: h }} />
      ))}
    </div>
  );
}

export function PlacementTest({ lab = false, bank, signedIn, currentLevel }: { lab?: boolean; bank: PlacementBank; signedIn: boolean; currentLevel: PlacementLevel | null }) {
  const [phase, setPhase] = useState<Phase>({ kind: "intro" });
  const [answers, setAnswers] = useState<PlacementAnswer[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);

  const step = nextStep(answers);
  const question = step.kind === "ask" ? bank[step.level][step.round - 1][step.index] : null;

  /** El audio arranca dentro del mismo toque: Safari no deja empezarlo después. */
  const ask = (q: PlacementQuestion | null) => {
    if (q?.skill === "oye") speakChinese(q.word.hanzi);
    heading.current?.focus({ preventScroll: true });
  };

  const start = () => {
    setAnswers([]);
    setPhase({ kind: "test" });
    const first = nextStep([]);
    if (first.kind === "ask") ask(bank[first.level][first.round - 1][first.index]);
  };

  const answer = (chosen: string | null) => {
    if (!question) return;
    const next = [...answers, { id: question.id, level: question.level, round: question.round, skill: question.skill, hit: chosen === question.answer, chosen }];
    setAnswers(next);
    const after = nextStep(next);
    if (after.kind === "done") return setPhase({ kind: "result", summary: summarize(next, bank) });
    ask(bank[after.level][after.round - 1][after.index]);
  };

  if (phase.kind === "intro") return <Intro lab={lab} onStart={start} onSkip={() => setPhase({ kind: "result", summary: null })} />;
  if (phase.kind === "result") return <Result lab={lab} summary={phase.summary} signedIn={signedIn} currentLevel={currentLevel} />;
  if (!question || step.kind !== "ask") return null;

  return (
    <PracticeFrame>
      <header className="flex flex-col gap-3 px-4 pt-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setPhase({ kind: "intro" })}>Salir</Button>
          <p className="flex-1 text-center text-xs font-semibold tracking-widest text-muted-foreground">
            HSK {step.level} · RONDA {step.round} · {step.index + 1} DE {ROUND_SIZE}
          </p>
          <span className="w-16" aria-hidden />
        </div>
        <Ladder reached={pegOf(step.level, step.round)} />
      </header>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pt-8 pb-4 sm:px-6">
        {question.skill === "lee" ? (
          <div className="flex flex-col items-center gap-1 text-center">
            <h1 ref={heading} tabIndex={-1} className="text-sm text-muted-foreground outline-none">¿Qué significa?</h1>
            <p lang="zh-CN" className="font-hanzi text-7xl leading-tight font-semibold">{question.word.hanzi}</p>
            <p className="text-xs text-muted-foreground">Sin pinyin: así se ve en un examen.</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <h1 ref={heading} tabIndex={-1} className="text-sm text-muted-foreground outline-none">¿Qué palabra oyes?</h1>
            <button
              type="button"
              onClick={() => speakChinese(question.word.hanzi)}
              aria-label="Escuchar otra vez"
              className="flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Volume2 className="size-10" aria-hidden />
            </button>
            <p className="text-xs text-muted-foreground">Puedes oírla otra vez.</p>
          </div>
        )}
        <AnswerList>
          {question.options.map((o) => (
            <li key={o}>
              <AnswerOption state="idle" pressed={false} onClick={() => answer(o)} lang={question.skill === "oye" ? "zh-CN" : undefined}>
                <span className={question.skill === "oye" ? "font-hanzi text-3xl" : "text-base font-medium text-balance"}>{o}</span>
              </AnswerOption>
            </li>
          ))}
        </AnswerList>
      </main>
      <PracticeActionBar className="flex-col items-stretch gap-1">
        <Button variant="outline" size="lg" className="border-2 border-dashed" onClick={() => answer(null)}>No lo sé</Button>
        <p className="text-center text-xs text-muted-foreground">Al tocar, pasa a la siguiente. No te dice si acertaste.</p>
      </PracticeActionBar>
    </PracticeFrame>
  );
}

function Intro({ lab, onStart, onSkip }: { lab: boolean; onStart: () => void; onSkip: () => void }) {
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {!lab && <Link href="/" className={cn(buttonVariants({ variant: "ghost" }), "-mt-3 self-start")}>Salir</Link>}
        <div className="rounded-2xl border border-border bg-card px-5 py-7 text-center shadow-sm">
          <p lang="zh-CN" className="font-hanzi text-4xl font-semibold">你会多少？</p>
          <h1 className="mt-1 font-display text-2xl font-semibold">¿Cuánto chino sabes ya?</h1>
          <p className="mt-3 text-sm text-muted-foreground">Para no enseñarte 你好 si ya pasaste HSK 1.</p>
        </div>
        <div>
          <Ladder reached={0} big />
          <div className="mt-1 flex justify-between px-1.5 text-xs text-muted-foreground"><span>HSK 1</span><span>HSK 2</span><span>HSK 3</span></div>
        </div>
        <ul className="flex flex-col gap-2 text-sm">
          <li>· Menos de 10 minutos: entre 5 y 36 preguntas, unas 20 de costumbre.</li>
          <li>· Si aciertas, sube; si fallas, se queda ahí.</li>
          <li>· Lees y escuchas palabras. No hay que escribir.</li>
          <li>· Si no sabes, toca <b>«No lo sé»</b>. Adivinar te sube a un nivel que no es el tuyo.</li>
        </ul>
      </main>
      <PracticeActionBar className="flex-col items-stretch gap-2">
        <Button size="lg" onClick={onStart}>Empezar</Button>
        <Button variant="ghost" onClick={onSkip}>No sé nada de chino: empiezo en HSK 1</Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}

function Bar({ label, tally, faint = false }: { label: string; tally: Tally; faint?: boolean }) {
  return (
    <div>
      <div className="flex justify-between text-sm"><b>{label}</b><span className="tabular-nums">{tally.hits} de {tally.total}</span></div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", faint ? "bg-primary/50" : "bg-primary")} style={{ width: `${tally.total ? (tally.hits / tally.total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

type Saved = { level: PlacementLevel } | "error" | null;

function Result({ lab, summary, signedIn, currentLevel }: { lab: boolean; summary: PlacementSummary | null; signedIn: boolean; currentLevel: PlacementLevel | null }) {
  const router = useRouter();
  const home = useLocaleRouter();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Saved>(null);
  const level: PlacementLevel = summary?.start ?? 1;

  const save = async (l: PlacementLevel) => {
    setBusy(true);
    const ok = await noteHomeChange(setStartLevel(l)).catch(() => false);
    if (ok && !lab) return home.push("/");
    setBusy(false);
    setSaved(ok ? { level: l } : "error");
  };

  // Otra prueba con otras palabras: el servidor baraja un banco nuevo en cada carga.
  const again = () => router.refresh();

  const bar = saved && saved !== "error" ? (
    <>
      <Link href="/lab/clase" className={buttonVariants({ size: "lg" })}>Ir a Clase de hoy</Link>
      <Button variant="ghost" onClick={again}>Repetir la prueba</Button>
    </>
  ) : signedIn ? (
    <>
      <Button size="lg" disabled={busy} onClick={() => save(level)}>{busy ? "Guardando…" : `Empezar en HSK ${level}`}</Button>
      {level > 1 && <Button variant="ghost" disabled={busy} onClick={() => save((level - 1) as PlacementLevel)}>Prefiero empezar en HSK {level - 1}</Button>}
    </>
  ) : (
    <>
      <Link href="/login" className={buttonVariants({ size: "lg" })}>Entrar para guardarlo</Link>
      <Button variant="ghost" onClick={again}>Repetir la prueba</Button>
    </>
  );

  return (
    <ResultsLayout
      title={`Empiezas en HSK ${level}`}
      summary={summary ? verdictText(summary) : "Empiezas por el principio, con las palabras más usadas."}
      detail={summary ? `${summary.asked} preguntas` : undefined}
      bar={bar}
    >
      {saved && saved !== "error" && (
        <p role="status" className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          Guardado: Clase de hoy empieza en HSK {saved.level}. Lo cambias cuando quieras ahí mismo o repitiendo la prueba.
        </p>
      )}
      {saved === "error" && <p role="alert" className="text-sm text-destructive">No se pudo guardar. Intenta de nuevo.</p>}
      {summary && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">POR NIVEL</h2>
            {summary.levels.map((l) => <Bar key={l.level} label={`HSK ${l.level}`} tally={l} faint={l.level > summary.start} />)}
          </section>
          <section className="grid grid-cols-2 gap-3">
            {(["lee", "oye"] as const).map((k) => (
              <div key={k} className="rounded-xl border border-border bg-card px-4 py-3">
                <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">{k === "lee" ? "LEES" : "OYES"}</h2>
                <p className="text-2xl font-semibold tabular-nums">{summary.skills[k].hits} de {summary.skills[k].total}</p>
              </div>
            ))}
          </section>
          {summary.listensWorse && <p className="-mt-3 text-sm text-muted-foreground">Oyes peor de lo que lees: conviene escuchar más.</p>}
          {summary.missed.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold tracking-widest text-muted-foreground">LAS QUE NO SUPISTE</h2>
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border bg-card">
                {summary.missed.map(({ question: q, chosen }) => (
                  <li key={q.id} className="flex items-center gap-3 px-4 py-2">
                    <span lang="zh-CN" className="font-hanzi text-2xl">{q.word.hanzi}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="text-muted-foreground">{q.word.pinyin}</span> · {q.word.meaning}
                      <span className="block text-xs text-muted-foreground">
                        {q.skill === "lee" ? "Leer" : "Escuchar"} · {chosen === null ? "No lo sabías" : `Elegiste «${chosen}»`}
                      </span>
                    </span>
                    <ReportButton
                      signedIn={signedIn}
                      target={{
                        exercise: q.skill === "lee" ? "elegir" : "oir",
                        itemId: `nivel:${q.word.hanzi}`,
                        question: q.skill === "lee" ? `¿Qué significa ${q.word.hanzi}?` : `¿Qué palabra oyes? (${q.word.hanzi})`,
                        expected: q.answer,
                        answer: chosen ?? "No lo sé",
                        correct: false,
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      {!saved && (
        <section className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <h2 className="font-semibold">Qué cambia si aceptas</h2>
          <ul className="mt-1 list-disc pl-5">
            <li>Clase de hoy saca las palabras nuevas de HSK {level} en adelante.</li>
            <li>Las de niveles anteriores no salen como nuevas. No se marca ninguna palabra como sabida.</li>
            {currentLevel && <li>Hoy tienes guardado HSK {currentLevel}.</li>}
          </ul>
        </section>
      )}
      <p className="text-center text-xs text-muted-foreground">
        Mide vocabulario, no gramática, y los significados aún no están revisados. En unas semanas, lo que practiques lo dirá mejor que esta prueba.
      </p>
    </ResultsLayout>
  );
}
