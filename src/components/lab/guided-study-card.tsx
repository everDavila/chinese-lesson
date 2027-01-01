"use client";

import "@/components/student/ficha-estudio.css";
import "./guided-study-card.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { Highlighted, Piece, buildFormula } from "@/components/present/card-back";
import { BookmarkButton } from "@/components/student/bookmark-button";
import { SentenceBookmarkButton } from "@/components/student/sentence-bookmark-button";
import { ToneText } from "@/components/student/tone-text";
import { usePracticeClock } from "@/components/student/use-practice-clock";
import { AutoAudioToggle, useAutoMuted } from "@/components/student/practice/audio-controls";
import { useClassFlow } from "@/components/student/practice/class-flow";
import { Marked, type Example } from "@/components/student/practice/example-sentence";
import { NotebookSay } from "@/components/student/practice/notebook";
import { PracticeActionBar, PracticeFrame, PracticeHeader } from "@/components/student/practice/practice-shell";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { drainOutbox, enqueueStudied } from "@/lib/outbox";
import { findHanzi, findTranslation } from "@/lib/sentence-highlight";
import { speakChinese } from "@/lib/speech";
import { categoryLabel, studentLabels } from "@/lib/student-labels";
import { cn } from "@/lib/utils";

// Piloto: la ficha del paso «Descubrir» de «Aprende guiado» en dos superficies (propuesta a partir del recorrido que
// trajo Ever, 2027-01-01). A un lado la palabra, su pinyin, su audio y cómo se forma; al otro, el significado y la
// palabra en sus frases, marcada en dorado. Debajo, lo demás de la ficha: matiz, otros usos y nota cultural. Regla de
// Ever: no se aprende solo la palabra, se enseña todo lo que tiene la ficha. Guarda lo mismo que «Estudiar»: cada palabra que dejas atrás queda como vista. Al
// terminar no muestra resultado: la sesión guiada pasa al paso siguiente.

export function GuidedStudyCard({ lesson, bookmarked = [], favorites = [] }: { lesson: Lesson; bookmarked?: string[]; /** Frases guardadas del alumno: cada frase lleva su corazón. */ favorites?: string[] }) {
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
  const sentences = [...(sense?.sentences ?? [])].filter((x) => x.zh).sort((a, b) => Number(Boolean(b.master)) - Number(Boolean(a.master)));
  const [first, ...rest] = sentences;
  const formulas = item.characters.flatMap((c) => buildFormula(c.char, c.info));
  const otherSenses = word.senses.filter((_, i) => i !== senseIndex);
  const [more, setMore] = useState(false);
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
      go(index + 1);
      return;
    }
    setSaving(true);
    await drainOutbox();
    flow?.finish();
  };
  const back = () => index > 0 && go(index - 1);
  const go = (i: number) => { setIndex(i); setMore(false); };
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
            {formulas.length > 0 && (
              <div className="gsc-built">
                <p className="gsc-eyebrow">{labels.howItsBuilt}</p>
                {formulas.map((f, i) => (
                  <p key={`${i}-${f.char}`} className="gsc-formula">
                    <Piece char={f.char} pinyin={f.pinyin} />
                    <span className="gsc-op">=</span>
                    {f.parts.map((p, j) => (
                      <span key={j} className="flex items-start gap-x-2">
                        {j > 0 && <span className="gsc-op">+</span>}
                        <Piece char={p.char} pinyin={p.pinyin} className={cn(p.role === "semantic" && "text-radical", p.role === "phonetic" && "text-phonetic")} />
                      </span>
                    ))}
                  </p>
                ))}
              </div>
            )}
          </section>
          <section className="gsc-info">
            <div>
              <p className="gsc-level">
                {word.hsk ? `HSK ${word.hsk === 7 ? "7–9" : word.hsk}` : labels.noHsk}
                {cat && ` · ${cat}`}
              </p>
              <h2 className="gsc-meaning" data-long={meaning.length > 44 || undefined}>{meaning}</h2>
            </div>
            {first && (
              <div className="gsc-context">
                <p className="gsc-eyebrow">En contexto</p>
                <ContextSentence sentence={first} hanzi={word.hanzi} meaning={meaning} favorites={favorites} />
                {rest.length > 0 && (
                  <>
                    <button type="button" className="gsc-toggle" aria-expanded={more} onClick={() => setMore(!more)}>
                      {more ? "Ver menos frases" : `Ver más frases (${rest.length})`}
                      <span className="fic-sign" aria-hidden />
                    </button>
                    {more && <ul className="gsc-more-sentences">{rest.map((sn, i) => <li key={i}><ContextSentence sentence={sn} hanzi={word.hanzi} meaning={meaning} favorites={favorites} /></li>)}</ul>}
                  </>
                )}
              </div>
            )}
          </section>
          {(sense?.nuance || otherSenses.length > 0 || word.culturalNote) && (
            <div className="fic gsc-folds">
              {sense?.nuance && (
                <Fold title={labels.nuance}><p className="leading-relaxed"><Highlighted text={sense.nuance.es} keyword={word.hanzi} small /></p></Fold>
              )}
              {otherSenses.length > 0 && (
                <Fold title={labels.otherUses}><ul className="space-y-2">{otherSenses.map((o, i) => <li key={i}>{o.meaning.es}</li>)}</ul></Fold>
              )}
              {word.culturalNote && (
                <Fold title={labels.culturalNote}><p className="leading-relaxed"><Highlighted text={word.culturalNote.es} keyword={word.hanzi} small /></p></Fold>
              )}
            </div>
          )}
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

/** Un apartado plegado, como en la ficha de «Estudiar». */
function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details>
      <summary><span>{title}</span><span className="fic-sign" aria-hidden /></summary>
      <div className="fic-body">{children}</div>
    </details>
  );
}

/** Una frase con la palabra marcada en dorado, su pinyin, la traducción con el significado resaltado y su audio. */
function ContextSentence({ sentence, hanzi, meaning, favorites }: { sentence: Example & { en?: string; key?: string }; hanzi: string; meaning: string; favorites: string[] }) {
  // Solo las frases de la base se pueden guardar: su clave empieza por «s:».
  const id = sentence.key?.startsWith("s:") ? sentence.key.slice(2) : null;
  return (
    <div className="gsc-sentence">
      <div className="min-w-0">
        <p lang="zh-Hans" className="gsc-zh"><Marked text={sentence.zh} span={findHanzi(sentence.zh, hanzi)} className="gsc-mark" /></p>
        {sentence.pinyin && <p lang="zh-Latn" className="gsc-py">{sentence.pinyin}</p>}
        {sentence.es && <p lang="es" className="gsc-es"><Marked text={sentence.es} span={findTranslation(sentence, meaning)} className="gsc-mark-es" /></p>}
      </div>
      <div className="gsc-acts">
        <NotebookSay text={sentence.zh} label="Oír la frase" />
        {id && <SentenceBookmarkButton key={id} sentenceId={id} initial={favorites.includes(id)} className="border-transparent bg-transparent" />}
      </div>
    </div>
  );
}
