"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { markStudied } from "@/actions/student";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { cardsForWordsHref } from "@/lib/practice-pick";
import { speakChinese } from "@/lib/speech";
import { BookmarkButton } from "./bookmark-button";
import { FichaEstudio } from "./ficha-estudio";
import { usePracticeClock } from "./use-practice-clock";
import { AutoAudioToggle, useAutoMuted } from "./practice/audio-controls";
import { PracticeFinished } from "./practice/practice-results";
import { PracticeFrame, PracticeHeader, REVIEW_CARDS, PracticeActionBar } from "./practice/practice-shell";
import { NextExercises } from "./practice/next-exercises";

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
  // Las marcas se guardan en orden y «Terminar» espera a la última, para no perderla al navegar.
  const marks = useRef<Promise<unknown>>(Promise.resolve());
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
    const input = { sessionId: sessionId.current, senseId: item.senseId, activeMs: activeMs() };
    marks.current = marks.current.then(() => markStudied(input)).catch(() => false);
  };
  const next = async () => {
    leave();
    if (index < count - 1) {
      setIndex(index + 1);
      return;
    }
    setSaving(true);
    await marks.current;
    setFinished(true);
  };
  const back = () => index > 0 && setIndex(index - 1);

  if (finished) {
    return (
      <PracticeFinished
        summary={`Conociste ${count} ${count === 1 ? "palabra nueva" : "palabras nuevas"}. Ya están en tu repaso: cuanto antes las recuerdes, mejor se fijan.`}
        primary={{ href: cardsForWordsHref(lesson.items.flatMap((i) => i.senseId ?? [])) ?? REVIEW_CARDS.href, label: "Repasarlas ahora" }}
      >
        <p lang="zh-Hans" className="text-center font-hanzi text-3xl tracking-wider">{lesson.items.slice(0, 8).map((i) => i.word.hanzi).join(" ")}{count > 8 ? " …" : ""}</p>
        {/* «Repasarlas ahora» ya es Tarjetas: la fila ofrece los demás. */}
        <Suspense fallback={null}><NextExercises words={lesson.items.flatMap((i) => i.senseId ?? [])} current="estudiar" className="md:text-center" exclude={["tarjeta"]} /></Suspense>
      </PracticeFinished>
    );
  }

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={index} count={count}>
        {signedIn && item.senseId && <BookmarkButton key={item.senseId} senseId={item.senseId} initial={bookmarked.includes(item.senseId)} />}
        <Button variant="outline" size="icon" aria-label="Escuchar la palabra" onClick={() => speakChinese(item.word.hanzi)}>
          <Volume2 />
        </Button>
        <AutoAudioToggle title />
      </PracticeHeader>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col overflow-y-auto px-4 pb-4 sm:px-6">
        <h1 className="sr-only">Conoce la palabra {index + 1} de {count}</h1>
        <FichaEstudio key={item.senseId ?? index} item={item} />
      </main>
      <PracticeActionBar>
        <Button variant="outline" size="icon-lg" aria-label="Palabra anterior" disabled={index === 0} onClick={back}>
          <ArrowLeft />
        </Button>
        <Button size="lg" className="flex-1" onClick={next} disabled={saving}>
          {index === count - 1 ? (saving ? "Guardando…" : "Terminar") : <>Siguiente palabra <ArrowRight /></>}
        </Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}
