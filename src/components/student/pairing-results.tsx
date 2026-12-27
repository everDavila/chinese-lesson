"use client";

import { Suspense, useState } from "react";
import { Check, ChevronRight, RotateCcw } from "lucide-react";
import { XiaomoMoment } from "@/components/mascot/XiaomoMoment";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { LessonItem } from "@/lib/lesson-types";
import { displayMeaning, type PairCard } from "@/lib/pairing";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { cn } from "@/lib/utils";
import { MorePracticeLink } from "./practice/more-practice-link";
import { NextExercises } from "./practice/next-exercises";
import { PracticeActionBar, PracticeFrame, REVIEW_CARDS } from "./practice/practice-shell";
import { WordSheet } from "./practice/word-sheet";
import { ToneText } from "./tone-text";

// Resultado de Emparejar, una sola vez al completar todas las rondas: cuántas a la
// primera, las palabras (primero las que hay que reforzar) y qué hacer después, con los
// botones fijos abajo. Tras «Practicar errores» se vuelve aquí: el resultado original no
// cambia, solo se dice cuántas se recuperaron. Tocar una palabra abre su ficha, con la
// oración en contexto. Desde `md` la cabecera va en horizontal, las palabras en dos columnas
// (se leen por filas: las que hay que reforzar siguen arriba) y los botones en una fila.

export function PairingResults({
  cards,
  items,
  weak,
  pending,
  reinforced,
  headingRef,
  onReinforce,
}: {
  cards: readonly PairCard[];
  /** El contenido completo de cada palabra (id de la ficha → ítem de la lección). */
  items: ReadonlyMap<string, LessonItem>;
  /** Falladas o resueltas con pista en la práctica. */
  weak: ReadonlySet<string>;
  /** De esas, las que aún no salieron bien en el refuerzo. */
  pending: ReadonlySet<string>;
  /** Si ya hizo al menos un refuerzo. */
  reinforced: boolean;
  headingRef: React.Ref<HTMLHeadingElement>;
  onReinforce: () => void;
}) {
  const rows = [...cards.filter((c) => weak.has(c.id)), ...cards.filter((c) => !weak.has(c.id))];
  const [open, setOpen] = useState<number | null>(null);
  const cardsHref = cardsForWordsHref(cards.map((c) => c.id));
  return (
    <PracticeFrame>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 md:max-w-4xl">
        <div className="flex flex-col items-center gap-2 text-center md:flex-row md:gap-5 md:text-left">
          <XiaomoMoment event="practice.complete" size={96} collapse />
          <div className="flex flex-col gap-2 md:gap-1">
          <h1 ref={headingRef} tabIndex={-1} className="scroll-mt-16 text-2xl font-semibold outline-none md:font-display md:text-3xl">¡Práctica completada!</h1>
          <p className="text-lg">{cards.length - weak.size} de {cards.length} a la primera</p>
          {reinforced && <p className="text-sm text-muted-foreground">Recuperaste {weak.size - pending.size} de {weak.size} practicando errores.</p>}
          </div>
        </div>
        <section className="flex flex-col">
          <h2 className="border-b border-border pb-2 font-medium">Palabras practicadas</h2>
          <ul className="md:grid md:grid-cols-2 md:gap-x-10">
            {rows.map((c, i) => (
              <li key={c.id} className="border-b border-border">
                <button type="button" aria-haspopup="dialog" onClick={() => setOpen(i)} className="flex h-full w-full cursor-pointer items-center gap-3 rounded-lg py-3 text-left transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                  <span lang="zh-Hans" className="min-w-12 shrink-0 text-center font-hanzi text-2xl">{c.hanzi}</span>
                  <span className="flex min-w-0 flex-1 flex-col wrap-break-word">
                    {c.pinyin && <ToneText pinyin={c.pinyin} colored className="text-sm font-medium" />}
                    <span className="text-sm">{displayMeaning(c.meaning)}</span>
                  </span>
                  {pending.has(c.id) ? (
                    <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-gold"><RotateCcw className="size-4" aria-hidden />Reforzar</span>
                  ) : (
                    <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground"><Check className="size-4 text-rating-3" aria-hidden />{weak.has(c.id) ? "Recuperada" : "Correcta"}</span>
                  )}
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <Suspense fallback={null}><NextExercises words={cards.map((c) => c.id)} current="emparejar" className="md:text-center" exclude={cardsHref ? ["tarjeta"] : []} /></Suspense>
        <div className="flex flex-wrap justify-center gap-x-2">
          {cardsHref && <Link href={cardsHref} className={cn(buttonVariants({ variant: "ghost" }))}>Repasar estas {cards.length} con tarjetas</Link>}
          <Link href="/estudiante" className={cn(buttonVariants({ variant: "ghost" }))}>Elegir otra práctica</Link>
        </div>
      </main>
      <WordSheet items={rows.flatMap((c) => items.get(c.id) ?? [])} index={open} onIndexChange={setOpen} />
      <PracticeActionBar className="max-w-2xl flex-col items-stretch md:max-w-4xl md:flex-row md:justify-center md:*:w-72">
        {pending.size > 0 && <Button size="lg" onClick={onReinforce}>Practicar errores ({pending.size})</Button>}
        <Suspense fallback={null}>
          <MorePracticeLink fallback={REVIEW_CARDS} size="lg" variant={pending.size > 0 ? "outline" : "default"} />
        </Suspense>
      </PracticeActionBar>
    </PracticeFrame>
  );
}
