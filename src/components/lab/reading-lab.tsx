"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, ChevronRight } from "lucide-react";
import { ReadingGame } from "@/components/student/reading-game";
import { buttonVariants } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import type { Reading } from "@/lib/reading";
import { cardMeta, nextReading, READING_LEVELS, readingHref, type PlannedReading, type ReadingCard, type ReadingLevel } from "@/lib/reading-list";
import { cn } from "@/lib/utils";
import { readingProgressStore } from "./reading-progress-store";

// Entrada del piloto de lecturas: nivel → lista → texto. Prototipo aprobado por Ever el 2026-12-27
// (BRIEF-LEE-TEXTOS.md, «Entrada por niveles»). Cada texto tiene su dirección (?texto=…): Atrás vuelve a la lista solo.

const FOCUS = "focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
const useReadings = () => useSyncExternalStore(readingProgressStore.subscribe, readingProgressStore.getSnapshot, readingProgressStore.getServerSnapshot);

/** La lista ya se abrió en esta visita: salir de un texto es volver atrás, a la altura donde estaba. Muere al recargar. */
let listVisited = false;

function Suggestion({ label, card, children }: { label: string; card: ReadingCard; children?: React.ReactNode }) {
  return (
    <section aria-label={label} className="flex flex-col gap-3 rounded-2xl border border-border bg-linear-to-br from-card to-accent p-4 shadow-[0_10px_30px_rgba(60,40,20,.08)]">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-gold">{label}</p>
        <h2 lang="zh-Hans" className="font-hanzi text-[1.625rem] leading-tight font-semibold">{card.title}</h2>
        <p>{card.titleEs}</p>
        <p className="text-sm text-muted-foreground">HSK {card.level} · {cardMeta(card)}</p>
      </div>
      {children}
    </section>
  );
}

export function ReadingEntry({ cards, planned }: { cards: readonly ReadingCard[]; planned: readonly PlannedReading[] }) {
  const { level, progress } = useReadings();
  useEffect(() => {
    listVisited = true;
  }, []);
  const next = nextReading(level, cards, progress);
  const pending = planned.filter((p) => p.level === level);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-1.5">
        <h1 className="font-display text-3xl font-semibold">Lecturas</h1>
        <p className="text-muted-foreground">Sigue el orden del nivel o elige el texto que quieras.</p>
      </div>

      <div role="group" aria-label="Nivel" className="grid grid-cols-3 gap-2">
        {READING_LEVELS.map((l) => {
          const own = cards.filter((c) => c.level === l);
          return (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => readingProgressStore.setLevel(l)} className={cn("rounded-xl border-2 px-2 py-2.5 text-center transition-colors", FOCUS, level === l ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted")}>
              <span className="block font-semibold">HSK {l}</span>
              <span className="block text-xs text-muted-foreground tabular-nums">{own.filter((c) => progress[c.id]).length} de {own.length}</span>
            </button>
          );
        })}
      </div>

      <Suggestion label={next.review ? "Vuelve a leer" : "Sigue con"} card={next.card}>
        <Link href={readingHref(next.card.id)} className={buttonVariants({ size: "lg" })}>Leer</Link>
      </Suggestion>

      <section aria-labelledby="lecturas-textos" className="flex flex-col gap-3">
        <h2 id="lecturas-textos" className="font-display text-xl font-semibold">Textos de HSK {level}</h2>
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {cards.filter((c) => c.level === level).map((c) => {
            const last = progress[c.id];
            const all = !!last && last[0] === last[1];
            return (
              <li key={c.id} className="border-t border-border first:border-t-0">
                <Link href={readingHref(c.id)} className={cn("flex items-center gap-3 rounded-2xl px-4 py-3 hover:bg-muted focus-visible:ring-inset", FOCUS)}>
                  <span className="min-w-0 flex-1">
                    <span lang="zh-Hans" className="block font-hanzi text-[1.375rem] leading-snug text-hanzi-ink">{c.title}</span>
                    <span className="block">{c.titleEs}</span>
                    <span className="block text-sm text-muted-foreground">{cardMeta(c)}</span>
                  </span>
                  {last && (
                    <span className={cn("flex shrink-0 items-center gap-1 text-sm tabular-nums", all ? "font-semibold text-(--dim-ctx)" : "text-muted-foreground")}>
                      {all && <Check aria-hidden className="size-4" />}
                      <span className="sr-only">Leído, preguntas bien: </span>
                      {last[0]} de {last[1]}
                    </span>
                  )}
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {pending.length > 0 && (
        <section aria-labelledby="lecturas-pendientes" className="flex flex-col gap-2">
          <h2 id="lecturas-pendientes" className="font-semibold text-muted-foreground">Por escribir</h2>
          <ul className="flex flex-col gap-2 text-muted-foreground">
            {pending.map((p) => (
              <li key={p.title}><span lang="zh-Hans" className="font-hanzi text-lg">{p.title}</span> · {p.titleEs}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-muted-foreground">Textos en borrador, sin revisar por la profesora. Tu avance se guarda solo en este navegador.</p>
    </main>
  );
}

export function ReadingText({ text, cards }: { text: Reading; cards: readonly ReadingCard[] }) {
  const router = useRouter();
  const { progress } = useReadings();
  // Next guarda la pantalla al salir de ella: al volver a abrir el texto se empieza de cero, no en el final de antes.
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    readingProgressStore.setLevel(text.level as ReadingLevel);
    return () => setVisit((v) => v + 1);
  }, [text.level]);

  const { card, review } = nextReading(text.level, cards, progress);
  const next = !review && card.id !== text.id ? card : null;
  return (
    <ReadingGame
      key={visit}
      text={text}
      onExit={() => (listVisited ? router.back() : router.replace("/lab/lee-un-texto"))}
      onFinish={(right) => readingProgressStore.record(text.id, right, text.questions.length)}
      // Reemplaza a este texto en el historial: Atrás lleva a la lista, no a los textos ya leídos.
      next={next && <Link replace href={readingHref(next.id)} className={buttonVariants({ size: "lg" })}>Leer el siguiente</Link>}
      suggestion={next && <Suggestion label="Sigue con" card={next} />}
    />
  );
}
