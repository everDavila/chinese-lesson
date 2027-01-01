"use client";

import "./guided-study-card.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { BookmarkButton } from "@/components/student/bookmark-button";
import { ToneText } from "@/components/student/tone-text";
import { usePracticeClock } from "@/components/student/use-practice-clock";
import { AutoAudioToggle, useAutoMuted } from "@/components/student/practice/audio-controls";
import { useClassFlow } from "@/components/student/practice/class-flow";
import { Marked, pickExample } from "@/components/student/practice/example-sentence";
import { NotebookSay } from "@/components/student/practice/notebook";
import { PracticeActionBar, PracticeFrame, PracticeHeader } from "@/components/student/practice/practice-shell";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { drainOutbox, enqueueStudied } from "@/lib/outbox";
import { findHanzi, findTranslation } from "@/lib/sentence-highlight";
import { speakChinese } from "@/lib/speech";
import { categoryLabel, studentLabels } from "@/lib/student-labels";

// Piloto: la ficha del paso «Descubrir» de «Aprende guiado» en dos superficies (propuesta a partir del recorrido que
// trajo Ever, 2027-01-01). A un lado la palabra, su pinyin y su audio; al otro, el significado y la palabra dentro de
// una frase, marcada en dorado. Guarda lo mismo que «Estudiar»: cada palabra que dejas atrás queda como vista. Al
// terminar no muestra resultado: la sesión guiada pasa al paso siguiente.

export function GuidedStudyCard({ lesson, bookmarked = [] }: { lesson: Lesson; bookmarked?: string[] }) {
  const flow = useClassFlow();
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const muted = useAutoMuted();
  const sessionId = useRef<string | null>(null);
  const { touch, activeMs } = usePracticeClock(() => {});
  const labels = studentLabels("es");

  const count = lesson.items.length;
  const item = lesson.items[index];
  const { word, senseIndex } = item;
  const sense = word.senses[senseIndex];
  const example = pickExample(sense?.sentences);
  const cat = sense?.category ? categoryLabel(sense.category, labels) : null;
  const meaning = sense?.meaning.es ?? "";

  // Al entrar en la palabra suena sola, como en «Estudiar».
  useEffect(() => {
    if (muted) return;
    const timer = setTimeout(() => speakChinese(word.hanzi), 300);
    return () => clearTimeout(timer);
  }, [index, muted, word.hanzi]);

  const leave = () => {
    touch();
    if (!item.senseId) return;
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
    await drainOutbox();
    flow?.finish();
  };
  const back = () => index > 0 && setIndex(index - 1);
  const last = index === count - 1;

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={index} count={count} notebook>
        {item.senseId && <BookmarkButton key={item.senseId} senseId={item.senseId} initial={bookmarked.includes(item.senseId)} />}
        <AutoAudioToggle title />
      </PracticeHeader>
      <main className="gsc-page">
        <h1 className="sr-only">Conoce la palabra {index + 1} de {count}</h1>
        <article key={item.senseId ?? index} className="gsc">
          <section className="gsc-word" data-n={Array.from(word.hanzi).length}>
            <p lang="zh-Hans" className="gsc-hanzi">{word.hanzi}</p>
            {sense && <ToneText pinyin={sense.pinyin} colored className="gsc-pinyin" />}
            <button type="button" className="gsc-say" aria-label="Escuchar la palabra" onClick={() => speakChinese(word.hanzi)}>
              <Volume2 className="size-5" aria-hidden />
            </button>
          </section>
          <section className="gsc-info">
            <div>
              <p className="gsc-level">
                {word.hsk ? `HSK ${word.hsk === 7 ? "7–9" : word.hsk}` : labels.noHsk}
                {cat && ` · ${cat}`}
              </p>
              <h2 className="gsc-meaning" data-long={meaning.length > 44 || undefined}>{meaning}</h2>
            </div>
            {example && (
              <div className="gsc-context">
                <p className="gsc-eyebrow">En contexto</p>
                <div className="gsc-sentence">
                  <div className="min-w-0">
                    <p lang="zh-Hans" className="gsc-zh"><Marked text={example.zh} span={findHanzi(example.zh, word.hanzi)} className="gsc-mark" /></p>
                    {example.pinyin && <p lang="zh-Latn" className="gsc-py">{example.pinyin}</p>}
                    {example.es && <p lang="es" className="gsc-es"><Marked text={example.es} span={findTranslation(example, meaning)} className="gsc-mark-es" /></p>}
                  </div>
                  <NotebookSay text={example.zh} label="Oír la frase" />
                </div>
              </div>
            )}
          </section>
        </article>
      </main>
      <PracticeActionBar notebook>
        <p className="gsc-hint">Lee la ficha y escucha la palabra antes de seguir.</p>
        <Button variant="outline" className="size-13" aria-label="Palabra anterior" disabled={index === 0} onClick={back}>
          <ArrowLeft />
        </Button>
        <Button className="gsc-next h-13 text-base font-semibold" onClick={next} disabled={saving}>
          {last ? (saving ? "Guardando…" : "Terminar") : <>Siguiente palabra <ArrowRight /></>}
        </Button>
      </PracticeActionBar>
    </PracticeFrame>
  );
}
