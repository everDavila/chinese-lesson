"use client";

import { useEffect, useRef, useState } from "react";
import type { CheckAnswer } from "@/actions/class-today";
import { NotebookCells, NotebookOption, NotebookSheet, MixedText } from "@/components/student/practice/notebook";
import { PracticeActionBar, PracticeFrame, PracticeHeader } from "@/components/student/practice/practice-shell";
import { ToneText } from "@/components/student/tone-text";
import { Button } from "@/components/ui/button";
import { meaningSize, splitMeaning } from "@/lib/choose-text";
import type { CheckWord, LoadedBlock } from "@/lib/class-data";
import { BLOCK_TITLE } from "@/lib/class-plan";
import { displayMeaning } from "@/lib/pairing";
import { cn } from "@/lib/utils";

// «¿Ya las sabes?» (BRIEF-PALABRAS-YA-SABIDAS.md): antes de enseñar, la clase pregunta. Se ve la palabra, sin pinyin
// ni audio, y se elige qué significa. No corrige en el momento: al final se ve cuáles ya sabía y cuáles aprende hoy.

/** Un segundo toque sin querer no responde la palabra siguiente. */
const SETTLE_MS = 250;
const STORE = "renshi:ya-las-sabes";

// Lo respondido se guarda en el teléfono hasta terminar: «Salir» y volver sigue donde iba.
function readAnswers(classId: string): CheckAnswer[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? "null");
    return saved?.classId === classId && Array.isArray(saved.answers) ? saved.answers : [];
  } catch {
    return [];
  }
}
function keepAnswers(classId: string, answers: CheckAnswer[] | null) {
  try {
    if (answers) localStorage.setItem(STORE, JSON.stringify({ classId, answers }));
    else localStorage.removeItem(STORE);
  } catch {
    // Sin almacenamiento solo se pierde poder seguir a mitad.
  }
}

export function CheckGame({ classId, material, onDone, onLeave }: { classId: string; material: Extract<LoadedBlock, { kind: "check" }>; onDone: (answers: CheckAnswer[]) => Promise<boolean>; onLeave: () => void }) {
  const { questions } = material;
  const [answers, setAnswers] = useState(() => readAnswers(classId).filter((a) => questions.some((q) => q.id === a.id)));
  const title = useRef<HTMLHeadingElement>(null);
  const ready = useRef(false);
  const current = questions.find((q) => !answers.some((a) => a.id === q.id));

  useEffect(() => {
    ready.current = false;
    const id = setTimeout(() => { ready.current = true; }, SETTLE_MS);
    window.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
    return () => clearTimeout(id);
  }, [current?.id]);

  const change = (next: CheckAnswer[]) => {
    setAnswers(next);
    keepAnswers(classId, next);
  };

  if (!current) {
    return (
      <CheckResult
        titleRef={title}
        material={material}
        answers={answers}
        onUnknown={(id) => change(answers.map((a) => (a.id === id ? { id, hit: false, gaveUp: true } : a)))}
        onDone={async () => {
          const ok = await onDone(answers);
          if (ok) keepAnswers(classId, null);
          return ok;
        }}
      />
    );
  }

  const answer = (a: CheckAnswer) => {
    if (!ready.current) return;
    change([...answers, a]);
  };
  return (
    <PracticeFrame>
      <PracticeHeader title={BLOCK_TITLE.comprobar} index={answers.length} count={questions.length} progress={{ value: answers.length, max: questions.length, label: "Palabras respondidas" }} onExit={onLeave} notebook />
      <NotebookSheet
        done={false}
        options={{ count: current.options.length }}
        ask={
          <>
            <div className="cua-stage"><NotebookCells hanzi={current.hanzi} empty={4} /></div>
            <div className="cua-q"><h1 ref={title} tabIndex={-1} className="outline-none">¿Qué significa?<span lang="zh-Hans" className="sr-only"> {current.hanzi}</span></h1></div>
          </>
        }
      >
        {current.options.map((o) => {
          const { main, rest } = splitMeaning(o.meaning);
          return (
            <li key={`${current.id}-${o.id}`}>
              <NotebookOption state="idle" pressed={false} onClick={() => answer({ id: current.id, hit: o.id === current.id })}>
                <span className="cua-main" data-size={meaningSize(main)}><MixedText text={main} /></span>
                {rest && main.length <= 38 && <span className="cua-rest"><MixedText text={rest} /></span>}
              </NotebookOption>
            </li>
          );
        })}
      </NotebookSheet>
      <PracticeActionBar className="max-w-[600px] *:flex-1">
        <Button size="lg" variant="outline" className="min-h-12" onClick={() => answer({ id: current.id, hit: false, gaveUp: true })}>No la sé</Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}

function CheckResult({ titleRef, material, answers, onUnknown, onDone }: { titleRef: React.RefObject<HTMLHeadingElement | null>; material: Extract<LoadedBlock, { kind: "check" }>; answers: CheckAnswer[]; onUnknown: (id: string) => void; onDone: () => Promise<boolean> }) {
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const { questions, pending, limit } = material;
  const hits = new Set(answers.filter((a) => a.hit).map((a) => a.id));
  const known = questions.filter((q) => hits.has(q.id));
  // El mismo orden con el que el servidor elige las de hoy (settlePlan).
  const waiting = [...pending, ...questions.filter((q) => !hits.has(q.id))].sort((a, b) => a.rank - b.rank);
  const today = waiting.slice(0, limit);
  const later = waiting.length - today.length;

  const send = async () => {
    setSending(true);
    setFailed(false);
    if (await onDone()) return;
    setSending(false);
    setFailed(true);
  };
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
        <h1 ref={titleRef} tabIndex={-1} className="font-display text-3xl font-semibold text-balance outline-none">{known.length ? `Ya sabías ${known.length} de ${questions.length}` : "Todas son nuevas para ti"}</h1>
        {today.length > 0 ? (
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-medium">{today.length === 1 ? "Hoy aprendes esta" : `Hoy aprendes estas ${today.length}`}</h2>
            <WordGrid>{today.map((w) => <li key={w.id} className="min-h-20 bg-card px-3 py-2.5"><Word word={w} big /></li>)}</WordGrid>
            {later > 0 && <p className="text-sm text-muted-foreground">{later === 1 ? "La otra queda" : `Las otras ${later} quedan`} para la próxima clase.</p>}
          </section>
        ) : (
          <p className="text-lg">Hoy no hay palabras nuevas. Seguimos con las que ya viste.</p>
        )}
        {known.length > 0 && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="text-lg font-medium">Estas ya las sabías</h2>
              <p className="text-sm text-muted-foreground">¿Le atinaste a alguna? Tócala y pasa a las nuevas.</p>
            </div>
            <WordGrid>
              {known.map((w) => (
                <li key={w.id} className="flex">
                  <button type="button" disabled={sending} onClick={() => onUnknown(w.id)} className="flex min-h-20 w-full flex-col items-start bg-card px-3 py-2.5 text-left hover:bg-muted focus-visible:relative focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring">
                    <Word word={w} />
                    <span className="sr-only">: no la sabía</span>
                  </button>
                </li>
              ))}
            </WordGrid>
          </section>
        )}
        {failed && <p role="alert" className="text-sm text-destructive">No pude guardarlo. Revisa tu conexión e inténtalo otra vez.</p>}
      </main>
      <PracticeActionBar className="max-w-xl *:flex-1">
        <Button size="lg" className="min-h-12" disabled={sending} onClick={() => void send()}>{sending ? "Guardando…" : "Seguir con la clase"}</Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}

/** Dos columnas con una sola línea entre casillas, como la hoja de cuaderno. */
const WordGrid = ({ children }: { children: React.ReactNode }) => (
  <ul className="grid grid-cols-2 gap-px border border-border bg-border [&>li:last-child:nth-child(odd)]:col-span-2">{children}</ul>
);

function Word({ word, big = false }: { word: CheckWord; big?: boolean }) {
  return (
    <>
      <span lang="zh-Hans" className={cn("block font-hanzi leading-tight", big ? "text-4xl text-(--hanzi-ink)" : "text-3xl text-muted-foreground")}>{word.hanzi}</span>
      <span className="mt-1 block text-sm"><ToneText pinyin={word.pinyin} colored={big} /></span>
      <span className="block text-sm wrap-break-word text-muted-foreground">{displayMeaning(word.meaning)}</span>
    </>
  );
}
