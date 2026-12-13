"use client";

import { useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import { buildQuestions, type ChooseCard, type ChooseQuestion } from "@/lib/choose";
import { seedFrom, seededRng } from "@/lib/pairing";
import { speakChinese } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { ToneText } from "./tone-text";
import { HanziCells } from "@/components/hanzi/hanzi-cells";
import { AnswerOption, answerState } from "./practice/answer-option";
import { AnswerList, PracticeBody, PracticeEmpty, MissedWords, PracticeFinished, PracticeFrame, firstTrySummary, PracticeHeader, nextLabel } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Elegir» (multi opción): se ve la palabra y se elige su significado, o
// se lee el significado y se elige su hanzi (se alternan). Como Escuchar y Completar,
// es reconocimiento con apoyo (opciones); el recorrido, el registro y los colores
// vienen de practice/. Aquí solo va la pregunta y cómo se ve cada opción.

export function ChooseGame({ lesson, signedIn = false }: { lesson: Lesson; signedIn?: boolean }) {
  const initial = useMemo<ChooseQuestion[]>(() => {
    const cards: ChooseCard[] = lesson.items.map((it, i) => {
      const sense = it.word.senses[it.senseIndex];
      return { id: it.senseId ?? `n${i}`, hanzi: it.word.hanzi, pinyin: sense?.pinyin ?? "", meaning: sense?.meaning.es ?? "" };
    });
    return buildQuestions(cards, seededRng(seedFrom(cards.map((c) => c.id).join(","))));
  }, [lesson]);
  const session = usePracticeSession({ initial, card: (q: ChooseQuestion) => q.card, signedIn });
  const [chosen, setChosen] = useState<string | null>(null);
  const [showPinyin, setShowPinyin] = useState(false);

  const { question } = session;
  if (!question) return <PracticeEmpty reason="Elegir necesita varias palabras con significados distintos para ofrecer opciones. Elige otra fuente." />;
  if (session.finished) return <PracticeFinished summary={firstTrySummary({ total: session.total, missed: session.firstMisses.length })}><MissedWords misses={session.firstMisses} /></PracticeFinished>;

  const { card, options, direction } = question;
  const toMeaning = direction === "hanzi-meaning";
  const checked = chosen !== null;
  const right = chosen === card.id;

  const pick = (option: ChooseCard) => {
    if (checked) return;
    setChosen(option.id);
    session.answer(option.id === card.id);
  };
  const next = () => {
    if (session.next()) setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={lesson.title} index={session.index} count={session.count}>
        <Button variant={showPinyin ? "secondary" : "outline"} aria-pressed={showPinyin} onClick={() => setShowPinyin(!showPinyin)}>Pinyin</Button>
      </PracticeHeader>
      <PracticeBody prompt={toMeaning ? "¿Qué significa?" : "¿Cuál es la palabra?"} retry={session.isRetry && !checked}>
        <div className="rounded-xl border border-border bg-card px-4 py-6 text-center">
          {toMeaning ? (
            <>
              <HanziCells hanzi={card.hanzi} />
              {(showPinyin || checked) && <ToneText pinyin={card.pinyin} colored={checked} className="mt-2 text-lg text-muted-foreground" />}
            </>
          ) : (
            <p className="text-2xl">{card.meaning}</p>
          )}
        </div>
        <AnswerList>
          {options.map((o) => (
            <li key={o.id}>
              <AnswerOption
                state={answerState({ checked, isAnswer: o.id === card.id, chosen: chosen === o.id })}
                pressed={chosen === o.id}
                onClick={() => pick(o)}
                lang={toMeaning ? "es" : "zh-Hans"}
              >
                {toMeaning ? (
                  <span className="text-lg">{o.meaning}</span>
                ) : (
                  <>
                    {(showPinyin || checked) && <ToneText pinyin={o.pinyin} colored={checked} className="text-sm text-muted-foreground" />}
                    <span lang="zh-Hans" className="font-hanzi text-3xl">{o.hanzi}</span>
                  </>
                )}
              </AnswerOption>
            </li>
          ))}
        </AnswerList>
      </PracticeBody>
      {checked && (
        <FeedbackPanel xiaomo result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "Era esta"} actionLabel={nextLabel(session.isLast)} onAction={next}>
          <p lang="zh-Hans" className="font-hanzi text-3xl">{card.hanzi}</p>
          <ToneText pinyin={card.pinyin} colored className="text-xl" />
          <p className="text-sm text-muted-foreground">{card.meaning}</p>
          <Button variant="outline" className="mt-2" onClick={() => speakChinese(card.hanzi)}><Volume2 aria-hidden /> Oír la palabra</Button>
          {!right && <p className="mt-1 text-sm text-muted-foreground">Esta vuelve al final.</p>}
        </FeedbackPanel>
      )}
    </PracticeFrame>
  );
}
