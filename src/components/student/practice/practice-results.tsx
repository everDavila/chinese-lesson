"use client";

import "./practice-results.css";
import { Suspense, useEffect, useRef, useState } from "react";
import { Check, ChevronRight, RotateCcw } from "lucide-react";
import { Xiaomo } from "@/components/mascot/Xiaomo";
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
import { NotebookCells } from "./notebook";
import { PracticeActionBar, PracticeFrame, REVIEW_CARDS } from "./practice-shell";
import { WordSheet } from "./word-sheet";

// Cómo termina una práctica: igual en todas (Ever, 2026-12-27). `ResultsLayout` es el armazón
// (título, resumen, contenido y botones fijos abajo); `PracticeResults`, el resultado de los
// ejercicios que corrigen (cuántas a la primera, las que hay que reforzar y las correctas), y
// `PracticeFinished`, el cierre de los que no llevan aciertos por palabra (Gramática, Estudiar).
// Este último es una página de cuaderno (D30, 2026-12-28): en tinta lo logrado, hueco lo que falta.
// Lo fallado no vuelve a la tanda: 10 son 10, y aquí se decide si se refuerza.

/** Título de la tanda de refuerzo, en la cabecera del ejercicio. */
export const REINFORCE_TITLE = "Palabras para reforzar";

export function ResultsLayout({ title = "¡Práctica completada!", summary, detail, bar, aside, calm = false, children }: {
  title?: string;
  summary: string;
  /** Línea menor bajo el resumen (cuántas se recuperaron). */
  detail?: string;
  /** Los botones fijos de abajo: uno o dos. */
  bar: React.ReactNode;
  /** Página de cuaderno: el resumen pasa a ser el titular y esto va debajo de la hoja (en escritorio, a su izquierda). */
  aside?: React.ReactNode;
  /** Falta más de la mitad: en la página de cuaderno, Xiaomo acompaña tranquilo en vez de celebrar. */
  calm?: boolean;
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
              {detail && <p>{detail}</p>}
            </div>
            {calm
              ? <div className="fin-xm" aria-hidden data-calm><Xiaomo expression="neutral" size={wide ? 208 : 128} eager /></div>
              : <XiaomoMoment event="practice.complete" size={wide ? 208 : 128} collapse className="fin-xm" />}
          </header>
          <div className="fin-page">{children}</div>
          <div className="fin-more">{aside}</div>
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
 * cuántas se recuperaron, y su hanzi se llena de tinta. En escritorio, la hoja va a la derecha.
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
  const [open, setOpen] = useState<number | null>(null);
  const weak = rows.filter((r) => missed.has(r.id));
  const right = rows.filter((r) => !missed.has(r.id));
  // La ficha recorre lo que se ve, en el mismo orden.
  const sheet = [...weak, ...right].filter((r) => items.has(r.id));
  const ids = rows.map((r) => r.id);
  const cardsHref = cardsForWordsHref(ids);
  // Todas las tiras miden lo mismo: las casillas de la palabra más larga, entre dos y cuatro.
  const cols = Math.min(4, Math.max(2, ...rows.filter((r) => !r.wide).map((r) => Array.from(r.hanzi).length)));
  const group = (title: string, list: readonly ResultRow[], hint?: string) =>
    list.length > 0 && (
      <section>
        <h2>{title} <span>· {list.length}</span></h2>
        {hint && <p className="fin-hint">{hint}</p>}
        <ul>
          {list.map((r) => (
            <li key={r.id}>
              <Row row={r} cols={cols} rightLabel={rightLabel} status={pending.has(r.id) ? "pending" : missed.has(r.id) ? "recovered" : "right"} onOpen={items.has(r.id) ? () => setOpen(sheet.indexOf(r)) : undefined} />
            </li>
          ))}
        </ul>
      </section>
    );
  const hollow = weak.filter((r) => pending.has(r.id) && !r.wide).length;
  const look = { size: "lg", variant: pending.size > 0 ? "outline" : "default" } as const;
  return (
    <ResultsLayout
      calm={pending.size > rows.length / 2}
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
      <div className="fin-sheet" style={{ ["--cols" as string]: cols }}>
        {group(`${nouns[1][0].toUpperCase()}${nouns[1].slice(1)} para reforzar`, weak, hollow === 0 ? undefined : hollow === 1 ? "La hueca te falta; al recuperarla, se llena de tinta." : "Las huecas te faltan; al recuperarlas, se llenan de tinta.")}
        {group(rightTitle, right)}
      </div>
      <WordSheet items={sheet.flatMap((r) => items.get(r.id) ?? [])} index={open} onIndexChange={setOpen} actions={sheetActions} />
    </ResultsLayout>
  );
}

function Row({ row, cols, rightLabel, status, onOpen }: { row: ResultRow; cols: number; rightLabel: string; status: "pending" | "recovered" | "right"; onOpen?: () => void }) {
  const length = Array.from(row.hanzi).length;
  // En las palabras, «Reforzar» y «Correcta» ya los dicen el título del grupo y la tinta: van para el lector de pantalla.
  // Una frase no va hueca (a ese tamaño no se lee), así que lleva su estado escrito.
  const shown = row.wide || status === "recovered";
  const body = (
    <>
      {!row.wide && (
        <>
          <span lang="zh-Hans" className="sr-only">{row.hanzi}</span>
          <span className="fin-cells" style={{ ["--n" as string]: Math.max(cols, length) }} aria-hidden><NotebookCells hanzi={row.hanzi} trail={Math.max(0, cols - length)} /></span>
        </>
      )}
      <span className="fin-text">
        {row.wide && <span lang="zh-Hans" className="fin-sentence">{row.hanzi}</span>}
        {!row.wide && row.pinyin && <ToneText pinyin={row.pinyin} colored className="fin-pinyin" />}
        {/* El punto que separa acepciones no empieza renglón. */}
        <span className="fin-meaning">{displayMeaning(row.meaning).replaceAll(" · ", "\u00a0· ")}</span>
        {row.note && <span className="fin-note">{row.note}</span>}
        <span className={shown ? "fin-state" : "sr-only"} data-status={status}>
          {status === "pending" ? <RotateCcw aria-hidden /> : <Check aria-hidden />}
          {status === "pending" ? "Reforzar" : status === "recovered" ? "Recuperada" : rightLabel}
        </span>
      </span>
      {onOpen && <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
    </>
  );
  const look = cn("fin-row", status === "pending" && "fin-hollow");
  if (!onOpen) return <div className={look}>{body}</div>;
  return <button type="button" aria-haspopup="dialog" onClick={onOpen} className={look}>{body}</button>;
}
