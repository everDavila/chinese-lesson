"use client";

import "./practice-results.css";
import { Suspense, useEffect, useRef, useState } from "react";
import { Xiaomo } from "@/components/mascot/Xiaomo";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson, LessonItem } from "@/lib/lesson-types";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { MOOD_FACE, resultMood, type ResultMood } from "@/lib/result-mood";
import { cn } from "@/lib/utils";
import { ContinueClass, useClassFlow } from "./class-flow";
import { MorePracticeLink } from "./more-practice-link";
import { NextExercises } from "./next-exercises";
import { PracticeActionBar, PracticeFrame, REVIEW_CARDS } from "./practice-shell";
import { ResultsSheet, type SheetRow } from "./results-sheet";

// Cómo termina una práctica: igual en todas (Ever, 2026-12-27). `ResultsLayout` es el armazón
// (título, resumen, contenido y botones fijos abajo) y `PracticeResults`, el resultado de los
// ejercicios que corrigen (cuántas a la primera, las que hay que reforzar y las correctas).
// Con `aside` es una página de cuaderno (D30): en tinta lo logrado, hueco lo que falta (results-sheet.tsx). Así terminan
// todos los ejercicios de Practicar y «Clase de hoy» (D25); sin `aside` quedan los pilotos del laboratorio y Conversa.
// Lo fallado no vuelve a la tanda: 10 son 10, y aquí se decide si se refuerza.

/** Título de la tanda de refuerzo, en la cabecera del ejercicio. */
export const REINFORCE_TITLE = "Palabras para reforzar";

export function ResultsLayout({ title = "¡Práctica completada!", summary, detail, bar, aside, mood = "reviewed", children }: {
  title?: string;
  summary: string;
  /** Línea menor bajo el resumen (cuántas se recuperaron). */
  detail?: string;
  /** Los botones fijos de abajo: uno o dos. */
  bar: React.ReactNode;
  /** Página de cuaderno: el resumen pasa a ser el titular y esto va debajo de la hoja (en escritorio, a su izquierda). `null` si no hay nada que ofrecer. */
  aside?: React.ReactNode;
  /** En la página de cuaderno, qué cara pone Xiaomo (D51). Sin nota que mirar, saluda. */
  mood?: ResultMood;
  children?: React.ReactNode;
}) {
  const flow = useClassFlow();
  const heading = useRef<HTMLHeadingElement>(null);
  // Solo se monta en el navegador, al terminar: se puede medir la ventana.
  const [wide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches);
  // Se llega desde la última pregunta: se empieza a leer desde arriba, por el título.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, []);
  // Dentro de «Clase de hoy» no hay resultados en medio: el cierre es uno solo.
  if (flow) return <ContinueClass />;
  if (aside !== undefined) {
    return (
      <PracticeFrame>
        <main className="fin">
          <header className="fin-head">
            <div>
              {/* El título entero recibe el foco: se oye qué terminó y cómo salió. */}
              <h1 ref={heading} tabIndex={-1}>
                <span className="fin-over">{title}</span>{" "}
                <span className="fin-score" data-long={summary.length > 26 || undefined}>{summary}</span>
              </h1>
            </div>
            {/* Solo celebra, con movimiento, si salió todo; las demás caras van quietas. */}
            <div className="fin-xm" aria-hidden data-mood={mood}>
              {mood === "all"
                ? <XiaomoMoment event="practice.complete" size={wide ? 208 : 128} collapse />
                : <Xiaomo expression={MOOD_FACE[mood]} size={wide ? 208 : 128} eager />}
            </div>
            {detail && <p>{detail}</p>}
          </header>
          <div className="fin-page">{children}</div>
          {aside && <div className="fin-more">{aside}</div>}
        </main>
        <PracticeActionBar className="fin-bar">{bar}</PracticeActionBar>
      </PracticeFrame>
    );
  }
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

export const OTHER = { href: "/estudiante", label: "Elegir otra práctica" } as const;

/** Un renglón de lo practicado; cómo quedó lo decide `PracticeResults`. */
export type ResultRow = Omit<SheetRow, "hollow" | "state" | "item">;

/** El contenido completo de cada palabra, por el id que arman los ejercicios: el del sentido o, en los ejemplos, `n` y su posición. */
export const itemsById = (lesson: Lesson): ReadonlyMap<string, LessonItem> => new Map(lesson.items.map((it, i) => [it.senseId ?? `n${i}`, it]));

/**
 * El resultado de un ejercicio que corrige. Tocar una palabra abre su ficha, con la oración en
 * contexto. Tras reforzar se vuelve aquí: el resultado original no cambia, solo se dice
 * cuántas se recuperaron, y su hanzi se llena de tinta. En escritorio, la hoja va a la derecha.
 */
export function PracticeResults({
  rows,
  items,
  missed,
  pending,
  unsure,
  reinforced,
  onReinforce,
  qualifier = "a la primera",
  nouns = ["palabra", "palabras"],
  rightTitle = "Correctas",
  rightLabel = "Correcta",
  current,
  more,
  sheetActions,
  children,
}: {
  /** Todo lo practicado, en su orden. */
  rows: readonly ResultRow[];
  items: ReadonlyMap<string, LessonItem>;
  /** Falladas (o resueltas con pista) en la práctica. */
  missed: ReadonlySet<string>;
  /** De esas, las que aún no salieron bien en el refuerzo. */
  pending: ReadonlySet<string>;
  /** Ni bien ni mal: no se pudo comprobar (Gramática, «usa la estructura»). Van en grupo aparte. */
  unsure?: { ids: ReadonlySet<string>; hint: string };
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
  /** Acciones sobre la palabra en su ficha (Escribir: «Ya la sé»). */
  sheetActions?: (item: LessonItem) => React.ReactNode;
  children?: React.ReactNode;
}) {
  const weak = rows.filter((r) => missed.has(r.id));
  const doubtful = rows.filter((r) => unsure?.ids.has(r.id));
  const right = rows.filter((r) => !missed.has(r.id) && !unsure?.ids.has(r.id));
  const ids = rows.map((r) => r.id);
  const cardsHref = cardsForWordsHref(ids);
  // En las palabras, «Reforzar» y «Correcta» ya los dicen el título del grupo y la tinta: van para el lector de pantalla.
  // Una frase no va hueca (a ese tamaño no se lee), así que lleva su estado escrito, salvo en Gramática, que ya dice qué respondiste.
  const row = (r: ResultRow): SheetRow => {
    const waiting = pending.has(r.id);
    const recovered = missed.has(r.id) && !waiting;
    return {
      ...r,
      item: items.get(r.id),
      hollow: waiting,
      wrong: recovered ? undefined : r.wrong,
      state: unsure?.ids.has(r.id) ? undefined : { label: waiting ? "Reforzar" : recovered ? "Recuperada" : rightLabel, pending: waiting, shown: recovered || (!!r.wide && !unsure && !r.wrong) },
    };
  };
  const hollow = weak.filter((r) => pending.has(r.id) && !r.wide).length;
  const look = { size: "lg", variant: pending.size > 0 ? "outline" : "default" } as const;
  return (
    <ResultsLayout
      // Lo que no se pudo confirmar no cuenta, ni a favor ni en contra.
      mood={resultMood(rows.length - doubtful.length - pending.size, rows.length - doubtful.length, missed.size > 0)}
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
      aside={
        <>
          <Suspense fallback={null}><NextExercises words={ids} current={current} className="fin-next" exclude={cardsHref ? ["tarjeta"] : []} /></Suspense>
          {cardsHref && <Link href={cardsHref} className={cn(buttonVariants({ variant: "ghost" }))}>{rows.length === 1 ? "Repasarla con tarjeta" : `Repasar estas ${rows.length} con tarjetas`}</Link>}
          {more !== null && <Link href={OTHER.href} className={cn(buttonVariants({ variant: "ghost" }))}>{OTHER.label}</Link>}
        </>
      }
    >
      {children}
      <ResultsSheet
        actions={sheetActions}
        groups={[
          { title: `${nouns[1][0].toUpperCase()}${nouns[1].slice(1)} para reforzar`, rows: weak.map(row), hint: hollow === 0 ? undefined : hollow === 1 ? "La hueca te falta; al recuperarla, se llena de tinta." : "Las huecas te faltan; al recuperarlas, se llenan de tinta." },
          { title: "Sin confirmar", rows: doubtful.map(row), hint: unsure?.hint },
          { title: rightTitle, rows: right.map(row) },
        ]}
      />
    </ResultsLayout>
  );
}
