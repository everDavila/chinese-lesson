"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, RotateCcw } from "lucide-react";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson, LessonItem } from "@/lib/lesson-types";
import { displayMeaning } from "@/lib/pairing";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";
import { ToneText } from "../tone-text";
import { ContinueClass, useClassFlow } from "./class-flow";
import { MorePracticeLink } from "./more-practice-link";
import { NextExercises } from "./next-exercises";
import { PracticeActionBar, PracticeFrame, REVIEW_CARDS } from "./practice-shell";
import { WordSheet } from "./word-sheet";

// Cómo termina una práctica: igual en todas (Ever, 2026-12-27). `ResultsLayout` es el armazón
// (título, resumen, contenido y botones fijos abajo); `PracticeResults`, el resultado de los
// ejercicios que corrigen (cuántas a la primera, las que hay que reforzar y las correctas), y
// `PracticeFinished`, el cierre de los que no llevan aciertos por palabra (Gramática, Estudiar).
// Lo fallado no vuelve a la tanda: 10 son 10, y aquí se decide si se refuerza.

/** Título de la tanda de refuerzo, en la cabecera del ejercicio. */
export const REINFORCE_TITLE = "Palabras para reforzar";

export function ResultsLayout({ title = "¡Práctica completada!", summary, detail, bar, children }: {
  title?: string;
  summary: string;
  /** Línea menor bajo el resumen (cuántas se recuperaron). */
  detail?: string;
  /** Los botones fijos de abajo: uno o dos. */
  bar: React.ReactNode;
  children?: React.ReactNode;
}) {
  const flow = useClassFlow();
  const heading = useRef<HTMLHeadingElement>(null);
  // Se llega desde la última pregunta: se empieza a leer desde arriba, por el título.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  // Dentro de «Clase de hoy» no hay resultados en medio: el cierre es uno solo.
  if (flow) return <ContinueClass />;
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:max-w-4xl">
        <div className="flex flex-col items-center gap-2 text-center md:flex-row md:gap-5 md:text-left">
          <XiaomoMoment event="practice.complete" size={96} collapse />
          <div className="flex flex-col gap-2 md:gap-1">
            <h1 ref={heading} tabIndex={-1} className="scroll-mt-16 text-2xl font-semibold outline-none md:font-display md:text-3xl">{title}</h1>
            <p className="text-lg text-balance">{summary}</p>
            {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
          </div>
        </div>
        {children}
      </main>
      <PracticeActionBar className="max-w-2xl flex-col items-stretch md:max-w-4xl md:flex-row md:justify-center md:*:w-72">{bar}</PracticeActionBar>
    </PracticeFrame>
  );
}

const OTHER = { href: "/estudiante", label: "Elegir otra práctica" } as const;

/** Cierre sin aciertos por palabra: el resumen, lo propio del ejercicio y la salida destacada. */
export function PracticeFinished({ summary, primary, children }: { summary: string; primary: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <ResultsLayout
      summary={summary}
      bar={
        <>
          <Link href={primary.href} className={cn(buttonVariants({ size: "lg" }))}>{primary.label}</Link>
          <Link href={OTHER.href} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{OTHER.label}</Link>
        </>
      }
    >
      {children}
    </ResultsLayout>
  );
}

export type ResultRow = {
  id: string;
  hanzi: string;
  pinyin?: string;
  meaning: string;
  /** `hanzi` es una frase entera (Ordenar): va a lo ancho, no en el recuadro. */
  wide?: boolean;
  /** Detalle propio del ejercicio, p. ej. lo que elegiste en su lugar. */
  note?: React.ReactNode;
};

/** El contenido completo de cada palabra, por el id que arman los ejercicios: el del sentido o, en los ejemplos, `n` y su posición. */
export const itemsById = (lesson: Lesson): ReadonlyMap<string, LessonItem> => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, it]));

/**
 * El resultado de un ejercicio que corrige. Tocar una palabra abre su ficha, con la oración en
 * contexto. Tras reforzar se vuelve aquí: el resultado original no cambia, solo se dice
 * cuántas se recuperaron. Desde `md` las palabras van en dos columnas.
 */
export function PracticeResults({
  rows,
  items,
  missed,
  pending,
  reinforced,
  onReinforce,
  qualifier = "a la primera",
  nouns = ["palabra", "palabras"],
  rightTitle = "Correctas",
  rightLabel = "Correcta",
  current,
  more,
  children,
}: {
  /** Todo lo practicado, en su orden. */
  rows: readonly ResultRow[];
  items: ReadonlyMap<string, LessonItem>;
  /** Falladas (o resueltas con pista) en la práctica. */
  missed: ReadonlySet<string>;
  /** De esas, las que aún no salieron bien en el refuerzo. */
  pending: ReadonlySet<string>;
  /** Si ya hizo al menos un refuerzo. */
  reinforced: boolean;
  onReinforce: () => void;
  /** Qué cuenta como acierto. */
  qualifier?: string;
  /** Lo que se refuerza, en singular y plural. */
  nouns?: readonly [string, string];
  /** Cómo se llama lo que salió bien, en grupo y en cada fila («Habla» no corrige: lo dice el alumno). */
  rightTitle?: string;
  rightLabel?: string;
  /** El ejercicio recién hecho, si no va en la URL. */
  current?: string;
  /** Lo que ofrece seguir. Por defecto, «N palabras más»; null si repetir traería las mismas (Tonos). */
  more?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const weak = rows.filter((r) => missed.has(r.id));
  const right = rows.filter((r) => !missed.has(r.id));
  // La ficha recorre lo que se ve, en el mismo orden.
  const sheet = [...weak, ...right].filter((r) => items.has(r.id));
  const ids = rows.map((r) => r.id);
  const cardsHref = cardsForWordsHref(ids);
  const group = (title: string, list: readonly ResultRow[]) =>
    list.length > 0 && (
      <section className="flex flex-col">
        <h2 className="border-b border-border pb-2 font-medium">{title} · {list.length}</h2>
        <ul className="md:grid md:grid-cols-2 md:gap-x-10">
          {list.map((r) => (
            <li key={r.id} className="border-b border-border">
              <Row row={r} rightLabel={rightLabel} status={pending.has(r.id) ? "pending" : missed.has(r.id) ? "recovered" : "right"} onOpen={items.has(r.id) ? () => setOpen(sheet.indexOf(r)) : undefined} />
            </li>
          ))}
        </ul>
      </section>
    );
  const look = { size: "lg", variant: pending.size > 0 ? "outline" : "default" } as const;
  return (
    <ResultsLayout
      summary={`${right.length} de ${rows.length} ${qualifier}`}
      detail={reinforced ? `Recuperaste ${weak.length - pending.size} de ${weak.length} al reforzar.` : undefined}
      bar={
        <>
          {pending.size > 0 && (
            <Button size="lg" onClick={() => { onReinforce(); window.scrollTo({ top: 0 }); }}>
              Reforzar {pending.size} {nouns[pending.size === 1 ? 0 : 1]}
            </Button>
          )}
          {more === null ? (
            <Link href={OTHER.href} className={cn(buttonVariants(look))}>{OTHER.label}</Link>
          ) : (
            more ?? <Suspense fallback={null}><MorePracticeLink fallback={REVIEW_CARDS} {...look} /></Suspense>
          )}
        </>
      }
    >
      {children}
      {group(`${nouns[1][0].toUpperCase()}${nouns[1].slice(1)} para reforzar`, weak)}
      {group(rightTitle, right)}
      <Suspense fallback={null}><NextExercises words={ids} current={current} className="md:text-center" exclude={cardsHref ? ["tarjeta"] : []} /></Suspense>
      <div className="flex flex-wrap justify-center gap-x-2">
        {cardsHref && <Link href={cardsHref} className={cn(buttonVariants({ variant: "ghost" }))}>{rows.length === 1 ? "Repasarla con tarjeta" : `Repasar estas ${rows.length} con tarjetas`}</Link>}
        {more !== null && <Link href={OTHER.href} className={cn(buttonVariants({ variant: "ghost" }))}>{OTHER.label}</Link>}
      </div>
      <WordSheet items={sheet.flatMap((r) => items.get(r.id) ?? [])} index={open} onIndexChange={setOpen} />
    </ResultsLayout>
  );
}

function Row({ row, rightLabel, status, onOpen }: { row: ResultRow; rightLabel: string; status: "pending" | "recovered" | "right"; onOpen?: () => void }) {
  const look = "flex h-full w-full items-center gap-3 rounded-lg py-3 text-left";
  const body = (
    <>
      {/* El recuadro crece con la palabra: dos o más hanzi van siempre en una línea. */}
      {!row.wide && <span lang="zh-Hans" className="flex h-12 min-w-12 shrink-0 items-center justify-center rounded-lg bg-muted px-2 font-hanzi text-2xl whitespace-nowrap">{row.hanzi}</span>}
      <span className="flex min-w-0 flex-1 flex-col wrap-break-word">
        {row.wide && <span lang="zh-Hans" className="font-hanzi text-xl">{row.hanzi}</span>}
        {!row.wide && row.pinyin && <ToneText pinyin={row.pinyin} colored className="text-sm font-medium" />}
        <span className="text-sm">{displayMeaning(row.meaning)}</span>
        {row.note && <span className="text-xs text-muted-foreground">{row.note}</span>}
      </span>
      {status === "pending" ? (
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-gold"><RotateCcw className="size-4" aria-hidden />Reforzar</span>
      ) : (
        <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground"><Check className="size-4 text-rating-3" aria-hidden />{status === "recovered" ? "Recuperada" : rightLabel}</span>
      )}
      {onOpen && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  if (!onOpen) return <div className={look}>{body}</div>;
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className={cn(look, "cursor-pointer transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}>{body}</button>
  );
}
