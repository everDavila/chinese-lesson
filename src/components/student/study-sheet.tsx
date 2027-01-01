"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Lesson } from "@/lib/lesson-types";
import { drainOutbox, enqueueStudied } from "@/lib/outbox";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { speakChinese } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { BookmarkButton } from "./bookmark-button";
import { FichaEstudio } from "./ficha-estudio";
import { usePracticeClock } from "./use-practice-clock";
import { AutoAudioToggle, useAutoMuted } from "./practice/audio-controls";
import { OTHER, ResultsLayout } from "./practice/practice-results";
import { ResultsSheet } from "./practice/results-sheet";
import { PracticeFrame, PracticeHeader, REVIEW_CARDS, PracticeActionBar } from "./practice/practice-shell";

// Ejercicio «Estudiar»: conocer palabras nuevas. Una ficha por palabra (la
// palabra, su pinyin, el significado y una frase; el resto plegado), sin giro
// ni valoración: solo se pasa. No guarda eventos; al pasar de una palabra la
// marca como vista (lista para repasar) y suma el tiempo a la sesión. Texto en
// español mientras sea piloto, como las otras tarjetas.

export function StudySheet({ lesson, signedIn = false, bookmarked = [] }: { lesson: Lesson; signedIn?: boolean; bookmarked?: string[] }) {
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const muted = useAutoMuted();
  const sessionId = useRef<string | null>(null);
  const { touch, activeMs } = usePracticeClock(() => {});

  const count = lesson.items.length;
  const item = lesson.items[index];

  // Al entrar en la palabra suena sola (solo la palabra). La pausa evita que suene a medias si pasas rápido.
  useEffect(() => {
    if (muted || finished) return;
    const timer = setTimeout(() => speakChinese(item.word.hanzi), 300);
    return () => clearTimeout(timer);
  }, [index, muted, finished, item.word.hanzi]);


  // La palabra que se deja atrás queda como vista.
  const leave = () => {
    touch();
    if (!signedIn || !item.senseId) return;
    sessionId.current ??= crypto.randomUUID();
    enqueueStudied({ sessionId: sessionId.current, senseId: item.senseId, activeMs: activeMs() });
  };
  const next = async () => {
    leave();
    if (index < count - 1) {
      setIndex(index + 1);
      return;
    }
    setSaving(true);
    // Lo que sigue (repasarlas, o el próximo bloque de la clase) las necesita ya guardadas.
    if (signedIn) await drainOutbox();
    setFinished(true);
  };
  const back = () => index > 0 && setIndex(index - 1);

  if (finished) {
    const ids = lesson.items.flatMap((i) => i.senseId ?? []);
    // Un solo paso recomendado, con su motivo (Ever, 2027-01-01: fuera los nueve botones de «Sigue con estas palabras»).
    // Escuchar pide cuatro palabras; con menos, tarjetas. Solo en este cierre: los de Practicar siguen con NextExercises.
    const listen = ids.length >= 4 ? `/estudiante?repaso=estas&palabras=${ids.join(",")}&ejercicio=escuchar` : null;
    const step = listen
      ? { href: listen, label: count === 1 ? "Escucharla" : `Escuchar las ${count}`, why: count === 1 ? "Ahora escúchala: reconócela por el sonido." : "Ahora escúchalas: reconócelas por el sonido." }
      : { href: cardsForWordsHref(ids) ?? REVIEW_CARDS.href, label: count === 1 ? "Repasarla ahora" : "Repasarlas ahora", why: count === 1 ? "Ahora repásala con una tarjeta: recuérdala sin ver la respuesta." : "Ahora repásalas con tarjetas: recuérdalas sin ver la respuesta." };
    return (
      <ResultsLayout
        summary={`Conociste ${count} ${count === 1 ? "palabra" : "palabras"}`}
        detail={signedIn ? `${count === 1 ? "Ya está en tu repaso." : "Ya están en tu repaso."} ${step.why}` : undefined}
        mood="learned"
        bar={
          <>
            <Link href={signedIn ? step.href : REVIEW_CARDS.href} className={cn(buttonVariants({ size: "lg" }))}>{signedIn ? step.label : REVIEW_CARDS.label}</Link>
            <Link href={OTHER.href} className={cn(buttonVariants({ size: "lg", variant: "outline" }))}>{OTHER.label}</Link>
          </>
        }
        aside={null}
      >
        <ResultsSheet
          groups={[{
            title: "Palabras nuevas",
            rows: lesson.items.map((it, i) => {
              const sense = it.word.senses[it.senseIndex];
              return { id: `${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin, meaning: sense?.meaning.es ?? "", item: it };
            }),
          }]}
        />
      </ResultsLayout>
    );
  }

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={index} count={count} notebook>
        {signedIn && item.senseId && <BookmarkButton key={item.senseId} senseId={item.senseId} initial={bookmarked.includes(item.senseId)} />}
        <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.word.hanzi)}>
          <Volume2 />
        </Button>
        <AutoAudioToggle title />
      </PracticeHeader>
      <main className="fic-page flex w-full flex-1 flex-col pb-6">
        <h1 className="sr-only">Conoce la palabra {index + 1} de {count}</h1>
        <FichaEstudio key={item.senseId ?? index} item={item} />
      </main>
      <PracticeActionBar notebook className="lg:max-w-[600px]">
        <Button variant="outline" className="size-13" aria-label="Palabra anterior" disabled={index === 0} onClick={back}>
          <ArrowLeft />
        </Button>
        <Button className="h-13 flex-1 text-base font-semibold" onClick={next} disabled={saving}>
          {index === count - 1 ? (saving ? "Guardando…" : "Terminar") : <>Siguiente palabra <ArrowRight /></>}
        </Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}
