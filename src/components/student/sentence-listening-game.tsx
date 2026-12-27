"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/lesson-types";
import type { SentenceQuestion } from "@/lib/listen-sentence";
import { moveAnswer } from "@/lib/reorder";
import { speakChinese, stopChinese, whenAudioReady } from "@/lib/speech";
import { FeedbackPanel } from "./feedback-panel";
import { AnswerMark, AnswerNote, AnswerOption, answerState } from "./practice/answer-option";
import { AutoAudioToggle, useAutoMuted, VoiceRateButton } from "./practice/audio-controls";
import { ExampleSentence } from "./practice/example-sentence";
import { itemsById, PracticeResults } from "./practice/practice-results";
import { nextLabel, PracticeBody, PracticeEmpty, PracticeFrame, PracticeHeader } from "./practice/practice-shell";
import { usePracticeSession } from "./practice/use-practice-session";

// Ejercicio «Escucha la frase»: suena una frase y se elige qué significa entre tres traducciones.
// Entrena entender de oído una frase entera; por eso el chino no se ve hasta responder. Las
// preguntas llegan armadas del servidor (src/lib/listen-sentence.ts). Acertar o fallar
// cuenta para la palabra de la que es la frase, como en los demás ejercicios.
// Feedback: la frase aparece en la tarjeta con su audio y cada opción fallada dice de qué frase es.

export function SentenceListeningGame({ lesson, questions, signedIn = false, more }: { lesson: Lesson; questions: readonly SentenceQuestion[]; signedIn?: boolean; /** Para seguir al terminar; por defecto, «N palabras más». */ more?: React.ReactNode }) {
  const session = usePracticeSession({ initial: questions, card: (q: SentenceQuestion) => q.card, signedIn, exercise: "frases", reorder: (q) => ({ ...q, options: moveAnswer(q.options) }) });
  const [chosen, setChosen] = useState<string | null>(null);
  const muted = useAutoMuted();
  const { question, finished } = session;

  useEffect(() => {
    if (muted || finished || !question) return;
    let cancel = () => {};
    const timer = setTimeout(() => { cancel = whenAudioReady(() => speakChinese(question.card.zh)); }, 400);
    return () => {
      clearTimeout(timer);
      cancel();
    };
  }, [question, muted, finished]);
  useEffect(() => stopChinese, []);

  if (!question) return <PracticeEmpty title="No hay frases" reason="Estas palabras aún no tienen frases de ejemplo. Elige otra fuente." />;
  if (finished) {
    return (
      <PracticeResults
        {...session.results}
        rows={session.cards.map((c) => ({ id: c.id, hanzi: c.zh, meaning: c.es, wide: true }))}
        items={itemsById(lesson)}
        nouns={["frase", "frases"]}
        more={more}
      />
    );
  }

  const { card, options } = question;
  const checked = chosen !== null;
  const right = chosen === card.zh;

  const pick = (zh: string) => {
    if (checked) return;
    setChosen(zh);
    session.answer(zh === card.zh, { kind: "meaning" });
  };
  const next = () => {
    stopChinese();
    session.next();
    setChosen(null);
  };

  return (
    <PracticeFrame>
      <PracticeHeader title={session.reinforcing ? "Frases para reforzar" : lesson.title} index={session.index} count={session.count}>
        <VoiceRateButton />
        <AutoAudioToggle />
      </PracticeHeader>
      <PracticeBody prompt="¿Qué significa lo que oyes?">
        {checked ? (
          <div className="flex min-h-28 items-center rounded-xl border border-border bg-card px-4 py-3">
            <ExampleSentence word={card} sentence={{ zh: card.zh, pinyin: card.zhPinyin, es: "" }} />
          </div>
        ) : (
          <div className="flex min-h-28 items-center justify-center">
            <Button size="lg" className="size-20 rounded-full" aria-label="Escuchar la frase" onClick={() => speakChinese(card.zh)}>
              <Volume2 className="size-8" />
            </Button>
          </div>
        )}
        {/* Una debajo de otra: son frases, no palabras. */}
        <ul className="flex flex-col gap-3">
          {options.map((o) => {
            const state = answerState({ checked, isAnswer: o.zh === card.zh, chosen: chosen === o.zh });
            return (
              <li key={o.zh}>
                <AnswerOption state={state} pressed={chosen === o.zh} onClick={() => pick(o.zh)} className="px-9 text-center">
                  <span lang="es">{o.es}</span>
                  {state === "wrong" && <AnswerNote lang="zh-Hans">{o.zh}</AnswerNote>}
                  <AnswerMark state={state} />
                </AnswerOption>
              </li>
            );
          })}
        </ul>
      </PracticeBody>
      {checked && <FeedbackPanel result={right ? "right" : "wrong"} title={right ? "¡Bien!" : "No era esa"} actionLabel={nextLabel(session.isLast)} onAction={next} />}
    </PracticeFrame>
  );
}
